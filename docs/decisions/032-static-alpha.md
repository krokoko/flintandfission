# 032. Ship a static alpha alongside the offline game

The graphical client owns both distributions. The offline release remains one game file. The hosted release splits models, textures, WebAssembly and audio into files that browsers can cache by content. The manual uses its own route and downloads its illustrations only when opened. Both editions run the same Rust simulation and save to browser storage.

The embedded release exceeds the [25 MiB static file limit](https://developers.cloudflare.com/workers/platform/limits/). Splitting it lets us start on Cloudflare Free without object storage. A remote simulation would add ongoing compute costs. No account service or gameplay API is required for a solo match.

Run `mise run check:cloud` to exercise the site from an isolated public directory. The build checks file sizes and count. To retire hosting, disable the deployment and keep distributing `mise run build:web`. Leave the hosted origin available until players can retrieve their saves.
