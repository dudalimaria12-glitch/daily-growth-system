import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// O app é todo autenticado e renderizado a pedido, então não precisa de cache
// incremental (R2/KV). Mantém o deploy sem recursos extras na Cloudflare.
export default defineCloudflareConfig({});
