
// Kolejka FIFO (concurrency = 1) pod CPU
class SerialQueue {
    constructor() {
        this.tail = Promise.resolve();
    }
    enqueue(fn) {
        const run = this.tail.then(fn, fn);
        this.tail = run.catch(() => { });
        return run;
    }
}
export const queue = new SerialQueue();