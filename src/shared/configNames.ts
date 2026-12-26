/**
 * C39.01 (2026-12-26): names of the files and folders a user can see on disk.
 *
 * The current names are the ones Butterfly writes. The legacy ones are still read,
 * so a project (or a teammate on an older version) keeps working without changes.
 */

/** Configuration folder, in the user's home and in each project. */
export const CONFIG_DIR_NAME = ".butterfly"
export const LEGACY_CONFIG_DIR_NAME = ".rencode"

/** Files the agent must not read. When both exist, both apply. */
export const IGNORE_FILE_NAME = ".butterflyignore"
export const LEGACY_IGNORE_FILE_NAME = ".rooignore"

/** Custom modes of a project. When both define the same mode, the current file wins. */
export const PROJECT_MODES_FILE_NAME = ".butterflymodes"
export const LEGACY_PROJECT_MODES_FILE_NAME = ".roomodes"
