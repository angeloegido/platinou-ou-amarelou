// Só em desenvolvimento: carrega as fotos de teste da pasta fixtures/ (não vão para o build de produção).
const urls = import.meta.glob("../../fixtures/[1-9]-*.jpg", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export async function fixtureFiles(): Promise<Blob[]> {
  const keys = Object.keys(urls).sort();
  return Promise.all(keys.map((k) => fetch(urls[k]).then((r) => r.blob())));
}
