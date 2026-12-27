# 015 · Epoch catalog and battlefield rendering

Accepted 18 December 2026. The simulation owns the rules. The offline client owns presentation.

The same progression is needed in rival orders, training, saves and a browsable guide. Independent JavaScript price tables would drift. The Rust epochs module owns halls and troop definitions. The WASM adapter publishes the guide through `atlas` and accepts `start_age` at initialization. Each new recruit has a distinct single-byte order code. Existing codes retain their meaning. Version 16 records the opening age separately for retries.

The renderer draws indexed gameplay positions in an orthographic WebGL scene and leaves hit testing in the existing coordinate system. A rotating camera would require picking and occlusion changes. The flat fallback keeps offline play available without WebGL. Both paths use the same model builders. The title illustration is packaged locally.

Verify with `mise run check:browser` and the native epochs tests. To reverse the renderer, disable creation of the WebGL context. To withdraw late epochs, block new starts and purchases first. Keep the catalog readable until affected saves can be migrated.
