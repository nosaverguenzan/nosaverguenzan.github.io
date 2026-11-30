window.ADB_CORPUS = {
  baseUrl: "https://huggingface.co",
  catalogoUrl: "https://huggingface.co/catalogo_obras.sqlite",
  cerebroUrl: "https://huggingface.co/cerebro_demotico.sqlite",
  async sha256Hex(texto) {
    const buf = new TextEncoder().encode(texto);
    const hash = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
};
