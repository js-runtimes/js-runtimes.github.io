class Shape { #size; constructor(size) { this.#size = size; } get area() { return this.#size ** 2; } static of(size) { return new this(size); } }
class Tile extends Shape { get area() { return super.area + 1; } }
const tile = Tile.of(3);
console.log('result ' + (tile.area === 10 && tile instanceof Shape));
