/* Online play: two copies of the app talk through a public MQTT broker over secure
 * WebSockets. No server of our own and no account: the host gets a short room code, the
 * rival types it in, and from then on both apps exchange small JSON messages.
 *
 *   room = CAW.net.host(onEvent)        -> room.code once it is online
 *   room = CAW.net.join(code, onEvent)
 *   room.send(obj); room.close()
 *   onEvent({ type: 'status', status: 'connecting' | 'online' | 'offline' | 'failed' })
 *   onEvent({ type: 'code', code })     (host only, once the room exists)
 *   onEvent({ type: 'peer', present })  rival seen / lost (no heartbeat for a while)
 *   onEvent({ type: 'msg', msg })       a message from the rival, exactly once, in order
 *
 * The broker only relays (QoS 0, nothing stored), so delivery is made reliable here:
 * every message carries a sequence number, the other side acknowledges what it has
 * processed, and anything unacknowledged is re-sent until it is. A phone that sleeps,
 * changes network or loses the socket simply reconnects and catches up. */
(function (global) {
  'use strict';
  const CAW = global.CAW || (global.CAW = {});

  /* Free public brokers (MQTT over wss). The room code says which one the host is on. */
  const BROKERS = [
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.emqx.io:8084/mqtt',
    'wss://test.mosquitto.org:8081/mqtt'
  ];
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no I/L/O/0/1: easy to read aloud
  const CODE_LEN = 5;
  const PREFIX = 'ataleoftheancientworld/v1/';
  const HEARTBEAT = 3000, PEER_TIMEOUT = 12000, CONNECT_TIMEOUT = 8000;

  function rnd(n) {
    const a = new Uint32Array(n);
    if (global.crypto && global.crypto.getRandomValues) global.crypto.getRandomValues(a);
    else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 4294967296);
    return Array.prototype.slice.call(a);
  }
  function makeCode(broker) {
    // first character: broker index (mod the broker count); the rest: random
    const r = rnd(CODE_LEN);
    let first = r[0] % ALPHA.length;
    first -= first % BROKERS.length; first += broker; if (first >= ALPHA.length) first -= BROKERS.length;
    return ALPHA[first] + r.slice(1).map(function (x) { return ALPHA[x % ALPHA.length]; }).join('');
  }
  function brokerOf(code) { return ALPHA.indexOf(code[0]) % BROKERS.length; }
  function cleanCode(s) {
    return String(s || '').toUpperCase().split('').filter(function (ch) { return ALPHA.indexOf(ch) >= 0; }).join('').slice(0, CODE_LEN);
  }
  function validCode(s) { return typeof s === 'string' && s.length === CODE_LEN && s.split('').every(function (ch) { return ALPHA.indexOf(ch) >= 0; }); }

  /* ------------------------------------------------------------ minimal MQTT 3.1.1 */
  const enc = new TextEncoder(), dec = new TextDecoder();
  function str(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255].concat(Array.prototype.slice.call(b)); }
  function remLen(n) { const o = []; do { let d = n % 128; n = Math.floor(n / 128); if (n > 0) d |= 128; o.push(d); } while (n > 0); return o; }
  function packet(type, body) { return new Uint8Array([type].concat(remLen(body.length), body)); }

  function Mqtt(url, topic, onMessage, onState) {
    const self = this;
    let ws = null, buf = new Uint8Array(0), ping = null, retry = null, tries = 0, closed = false, connTimer = null;
    const clientId = 'caw' + rnd(2).map(function (x) { return x.toString(36); }).join('').slice(0, 16);
    self.online = false;

    function setOnline(v, why) { if (self.online !== v || why) { self.online = v; onState(v, why); } }
    function raw(bytes) { if (ws && ws.readyState === 1) { try { ws.send(bytes); return true; } catch (e) { /* ignore */ } } return false; }

    function connect() {
      if (closed) return;
      clearTimeout(retry);
      try { ws = new WebSocket(url, ['mqtt']); } catch (e) { schedule(); return; }
      ws.binaryType = 'arraybuffer';
      buf = new Uint8Array(0);
      const me = ws;
      connTimer = setTimeout(function () { if (ws === me && !self.online) { try { me.close(); } catch (e) { /* ignore */ } } }, CONNECT_TIMEOUT);
      ws.onopen = function () {
        // CONNECT: protocol "MQTT" level 4, clean session, keep-alive 30 s
        raw(packet(0x10, str('MQTT').concat([4, 0x02, 0, 30], str(clientId))));
      };
      ws.onmessage = function (ev) {
        const add = new Uint8Array(ev.data), nb = new Uint8Array(buf.length + add.length);
        nb.set(buf); nb.set(add, buf.length); buf = nb;
        parse();
      };
      ws.onclose = function () {
        if (ws !== me) return;
        clearTimeout(connTimer); clearInterval(ping); ping = null;
        ws = null;
        setOnline(false);
        schedule();
      };
      ws.onerror = function () { /* onclose follows */ };
    }
    function schedule() {
      if (closed) return;
      tries++;
      onState(false, tries);
      retry = setTimeout(connect, Math.min(10000, 600 * Math.pow(1.6, tries)));
    }
    function parse() {
      for (;;) {
        if (buf.length < 2) return;
        let mul = 1, len = 0, i = 1, byte;
        do {
          if (i >= buf.length) return;
          byte = buf[i++]; len += (byte & 127) * mul; mul *= 128;
        } while (byte & 128);
        if (buf.length < i + len) return;
        const type = buf[0] & 0xf0, body = buf.subarray(i, i + len);
        if (type === 0x20) {                                   // CONNACK
          clearTimeout(connTimer);
          if (body[1] !== 0) { try { ws.close(); } catch (e) { /* ignore */ } return; }
          tries = 0;
          raw(packet(0x82, [0, 1].concat(str(topic), [0])));    // SUBSCRIBE QoS 0
          clearInterval(ping);
          ping = setInterval(function () { raw(new Uint8Array([0xc0, 0])); }, 20000);
          setOnline(true);
        } else if (type === 0x30) {                            // PUBLISH
          const tl = (body[0] << 8) | body[1];
          const t = dec.decode(body.subarray(2, 2 + tl));
          let off = 2 + tl;
          if (buf[0] & 0x06) off += 2;                         // QoS > 0 carries a packet id
          try { onMessage(t, dec.decode(body.subarray(off))); } catch (e) { /* ignore a bad message */ }
        }
        buf = buf.slice(i + len);
      }
    }

    self.publish = function (t, text) { return raw(packet(0x30, str(t).concat(Array.prototype.slice.call(enc.encode(text))))); };
    self.kick = function () { if (!ws && !closed) { tries = 0; connect(); } };
    self.close = function () {
      closed = true; clearTimeout(retry); clearInterval(ping); clearTimeout(connTimer);
      if (ws) { try { raw(new Uint8Array([0xe0, 0])); ws.close(); } catch (e) { /* ignore */ } }
      ws = null; self.online = false;
    };
    connect();
  }

  /* ------------------------------------------------------------ a reliable room */
  function Room(role, onEvent) {
    const self = this;
    const sid = rnd(2).map(function (x) { return x.toString(36); }).join('').slice(0, 10);
    let mq = null, outbox = [], nextN = 1, rx = 0, peerSid = null, lastSeen = 0, present = false, locked = false;
    let hb = null, closed = false;
    self.role = role; self.code = null; self.status = 'connecting';

    function emit(e) { try { onEvent(e); } catch (err) { if (global.console) console.error(err); } }
    function topic(r) { return PREFIX + self.code + '/' + r; }
    function flush(force) {
      if (!mq || !mq.online || !self.code) return;
      if (!outbox.length && !force) return;
      mq.publish(topic(role), JSON.stringify({ s: sid, a: rx, p: outbox }));
    }
    function receive(text) {
      let pkt;
      try { pkt = JSON.parse(text); } catch (e) { return; }
      if (!pkt || typeof pkt.s !== 'string') return;
      if (pkt.s !== peerSid) {
        if (locked && peerSid) return;                         // a stranger with the same code
        peerSid = pkt.s; rx = 0;
      }
      lastSeen = Date.now();
      if (!present) { present = true; emit({ type: 'peer', present: true }); }
      if (typeof pkt.a === 'number') outbox = outbox.filter(function (m) { return m.n > pkt.a; });
      const list = Array.isArray(pkt.p) ? pkt.p : [];
      list.forEach(function (m) {
        if (m && m.n === rx + 1) { rx++; emit({ type: 'msg', msg: m.m }); }
      });
      if (list.length) flush(true);                            // acknowledge (and piggy-back)
    }
    function beat() {
      if (closed) return;
      flush(true);
      if (present && Date.now() - lastSeen > PEER_TIMEOUT) { present = false; emit({ type: 'peer', present: false }); }
    }
    function open(brokerIndex, onFail) {
      let everOnline = false;
      mq = new Mqtt(BROKERS[brokerIndex], PREFIX + (self.code || '_') + '/' + (role === 'h' ? 'g' : 'h'), function (t, text) {
        if (t === topic(role === 'h' ? 'g' : 'h')) receive(text);
      }, function (online, tries) {
        if (online) {
          everOnline = true;
          self.status = 'online'; emit({ type: 'status', status: 'online' });
          flush(true);
        } else {
          if (!everOnline && onFail && tries >= 2) { const m = mq; mq = null; m.close(); onFail(); return; }
          self.status = 'offline'; emit({ type: 'status', status: 'offline' });
        }
      });
    }

    self.send = function (m) { outbox.push({ n: nextN++, m: m }); flush(); };
    /* Once the match is on, ignore anyone else who types the same code. */
    self.lock = function () { locked = true; };
    self.present = function () { return present; };
    self.wake = function () { if (mq) mq.kick(); flush(true); };
    self.close = function () {
      if (closed) return;
      closed = true; clearInterval(hb);
      flush(true);
      const m = mq;
      setTimeout(function () { if (m) m.close(); }, 400);
    };

    /* The host tries the brokers in turn and names the room after the one that works. */
    self._host = function () {
      let i = 0;
      const attempt = function () {
        if (closed) return;
        if (i >= BROKERS.length) { self.status = 'failed'; emit({ type: 'status', status: 'failed' }); return; }
        self.code = makeCode(i);
        open(i++, attempt);
        const m = mq;
        const announce = function () { if (m === mq && m && m.online) { emit({ type: 'code', code: self.code }); } else if (m === mq && !closed) setTimeout(announce, 200); };
        announce();
      };
      attempt();
    };
    self._join = function (code) {
      self.code = code;
      open(brokerOf(code), null);
    };
    hb = setInterval(beat, HEARTBEAT);
  }

  function host(onEvent) { const r = new Room('h', onEvent); r._host(); return r; }
  function join(code, onEvent) { const r = new Room('g', onEvent); r._join(code); return r; }

  CAW.net = { host: host, join: join, cleanCode: cleanCode, validCode: validCode, CODE_LEN: CODE_LEN, BROKERS: BROKERS };
})(typeof window !== 'undefined' ? window : globalThis);
