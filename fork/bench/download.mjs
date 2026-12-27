/** The text at `url`. GitHub sometimes answers with an error of its own or not at all, which passes. */
export const download = async (url, attempts = 6) => {
  const response = await fetch(url).catch(error => ({ status: 503, statusText: error.message }));
  if (response.ok) return response.text();
  if (attempts === 1 || (response.status < 500 && response.status !== 429)) throw new Error(`${url}: ${response.status} ${response.statusText}`);
  await new Promise(resolve => setTimeout(resolve, 10_000));
  return download(url, attempts - 1);
};
