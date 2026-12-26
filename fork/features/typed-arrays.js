const bytes = new Uint8Array([0, 0, 128, 63]);
const floats = new Float32Array(bytes.buffer);
console.log('result ' + (floats[0] === 1 && new DataView(bytes.buffer).getUint16(2) === 32831));
