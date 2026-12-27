// Compiles with js2 in a thread that stays for the next test, which saves its start. The runner wants an answer at once,
// so this waits for the thread.
import { MessageChannel, Worker, receiveMessageOnPort } from 'node:worker_threads';

/** After so many tests a new thread starts, because the compiler keeps some memory of each. */
const TESTS_OF_A_THREAD = 300;

/** `folder` is where the modules are kept that both targets start from. */
export default (bundle, folder, limit) => {
  let thread;
  const start = () => {
    const { port1: port, port2 } = new MessageChannel();
    const signal = new Int32Array(new SharedArrayBuffer(4));
    const worker = new Worker(bundle, {
      workerData: { port: port2, signal, folder }, transferList: [ port2 ],
      resourceLimits: { maxOldGenerationSizeMb: 4096, stackSizeMb: 1 } // the stack that node gives a program
    });
    worker.on('error', () => {}); // seen as no answer
    return { worker, port, signal, left: TESTS_OF_A_THREAD };
  };

  /** Answers { refused }, why the test does not compile if that is so, or undefined if the thread gave no answer. */
  return task => {
    thread ??= start();
    const { worker, port, signal } = thread;
    Atomics.store(signal, 0, 0);
    port.postMessage(task);
    Atomics.wait(signal, 0, 0, limit);
    const answer = receiveMessageOnPort(port)?.message;
    if (!answer || --thread.left === 0) {
      worker.terminate();
      port.close();
      thread = undefined;
    }
    return answer;
  };
};
