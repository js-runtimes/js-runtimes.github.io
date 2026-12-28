// What a test may ask of its host (test262's INTERPRETING.md), with what Node.js has for it: node:vm and node:worker_threads.
var print = function (value) {
  console.log(String(value));
};

var $262 = (function () {
  var vm = process.getBuiltinModule('node:vm');
  var threads = process.getBuiltinModule('node:worker_threads');

  /** What all agents share: how many of them have received the broadcast, and a place to sleep at. */
  var RECEIVED = 0, SLEEP = 1;
  var shared = new Int32Array(new SharedArrayBuffer(8));

  /** Runs in each agent, from its text. */
  function agentMain(threads) {
    var data = threads.workerData, receiver = null, broadcasts = [];
    var receive = function () {
      if (!receiver || !broadcasts.length) return;
      var callback = receiver;
      receiver = null;
      callback.apply(null, broadcasts.shift());
    };
    threads.parentPort.on('message', function (broadcast) {
      Atomics.add(data.shared, data.RECEIVED, 1);
      Atomics.notify(data.shared, data.RECEIVED);
      broadcasts.push(broadcast);
      receive();
    });
    globalThis.$262 = {
      agent: {
        receiveBroadcast: function (callback) {
          receiver = callback;
          receive();
        },
        report: function (message) { data.reports.postMessage(String(message)); },
        sleep: function (ms) { Atomics.wait(data.shared, data.SLEEP, 0, ms); },
        monotonicNow: function () { return performance.now(); },
        leaving: function () {}
      }
    };
    (0, eval)(data.script);
  }

  var agents = [];
  var agent = {
    start: function (script) {
      var channel = new threads.MessageChannel();
      var worker = new threads.Worker('(' + agentMain + ')(require("node:worker_threads"))', {
        eval: true,
        workerData: { script: script, shared: shared, RECEIVED: RECEIVED, SLEEP: SLEEP, reports: channel.port2 },
        transferList: [ channel.port2 ]
      });
      worker.unref();
      agents.push({ worker: worker, reports: channel.port1 });
    },
    broadcast: function (buffer, id) {
      Atomics.store(shared, RECEIVED, 0);
      agents.forEach(function (x) { x.worker.postMessage([ buffer, id ]); });
      for (var received; (received = Atomics.load(shared, RECEIVED)) < agents.length;) Atomics.wait(shared, RECEIVED, received);
    },
    getReport: function () {
      for (var i = 0; i < agents.length; i++) {
        var report = threads.receiveMessageOnPort(agents[i].reports);
        if (report) return report.message;
      }
      return null;
    },
    sleep: function (ms) { Atomics.wait(shared, SLEEP, 0, ms); },
    monotonicNow: function () { return performance.now(); }
  };

  var hooksOf = function (global, evalScript) {
    return {
      global: global,
      evalScript: evalScript,
      createRealm: function () {
        var other = vm.createContext(vm.constants.DONT_CONTEXTIFY);
        return other.$262 = hooksOf(other, function (source) { return vm.runInContext(source, other); });
      },
      detachArrayBuffer: function (buffer) { buffer.transfer(); },
      gc: function () { gc(); },
      agent: agent
    };
  };
  return hooksOf(globalThis, function (source) { return vm.runInThisContext(source); });
})();
