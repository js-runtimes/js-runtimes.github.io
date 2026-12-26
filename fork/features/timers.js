const order = [];
setTimeout(() => { order.push('later'); console.log('result ' + (order.join() === 'now,later')); }, 20);
order.push('now');
