// Built-in and own objects get methods after they were made.
function Point(x) { this.x = x; }
const point = new Point(20);
Point.prototype.twice = function () { return this.x * 2; };
Array.prototype.last = function () { return this[this.length - 1]; };
const other = Object.create({ inherited: 1 });
Object.setPrototypeOf(other, { inherited: 2 });
console.log('result ' + (point.twice() === 40 && [1, 2, 3].last() === 3 && other.inherited === 2));
