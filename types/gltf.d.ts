/**
 * Type declarations for `open-dice-dnd/gltf`: a model loader for `setModelLoader` that reads
 * .glb and .gltf files with three's GLTFLoader, bundled against the library's own `three`.
 * ES module only.
 */
import type { Group } from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Options for {@link createGltfModelLoader}. */
export interface GltfModelLoaderOptions {
    /** Passed to `fetch` (credentials, headers). */
    fetchOptions?: RequestInit;
    /** A configured GLTFLoader (for example with a Draco or meshopt decoder) to use instead of a plain one. */
    loader?: GLTFLoader;
}

/**
 * A model loader for `setModelLoader`: fetches `src`, parses it and resolves its scene. Rejects
 * on an HTTP error or a parse failure.
 *
 * ```ts
 * import { setModelLoader } from 'open-dice-dnd';
 * import { createGltfModelLoader } from 'open-dice-dnd/gltf';
 * setModelLoader(createGltfModelLoader());
 * ```
 */
export declare function createGltfModelLoader(options?: GltfModelLoaderOptions): (src: string) => Promise<Group>;
