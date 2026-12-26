const address = new URL('https://example.org/a?b=c');
const bytes = new TextEncoder().encode('é');
console.log('result ' + (address.hostname === 'example.org' && address.searchParams.get('b') === 'c' && bytes.length === 2 && new TextDecoder().decode(bytes) === 'é'));
