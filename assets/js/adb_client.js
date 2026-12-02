window.ADB_CORPUS = {
  baseUrl: "https://github.com",
  catalogoUrl: "/assets/db/catalogo_global.json?v=41",
  cerebroUrl: "https://github.com/cerebro_filosofico_limpio.sqlite.gz",
  async sha256Hex(texto) {
    const buf = new TextEncoder().encode(texto);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
};
