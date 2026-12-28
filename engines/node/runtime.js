// What a test may ask of its host (test262's INTERPRETING.md), by node:vm. No $262.agent: the runner puts test262's own
// atomicsHelper.js, which needs it, in front of this text, so that no engine without a built-in $262 can pass those tests.
var print = function (value) {
  console.log(String(value));
};

var $262 = (function () {
  var vm = process.getBuiltinModule('node:vm');
  var hooksOf = function (global, evalScript) {
    return {
      global: global,
      evalScript: evalScript,
      createRealm: function () {
        var other = vm.createContext(vm.constants.DONT_CONTEXTIFY);
        return other.$262 = hooksOf(other, function (source) { return vm.runInContext(source, other); });
      },
      detachArrayBuffer: function (buffer) { buffer.transfer(); },
      gc: function () { gc(); }
    };
  };
  return hooksOf(globalThis, function (source) { return vm.runInThisContext(source); });
})();
