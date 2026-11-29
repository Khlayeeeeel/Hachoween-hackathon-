/goal

Continue from the completed desktop-shell checkpoint. Read the build contract, browser-desktop architecture addendum, and previous walkthroughs.

Build the restricted local desktop bridge and a real Files application. All filesystem operations must remain inside the configured MIRAGE workspace root.

## Desktop bridge

Create a local Node.js service under `desktop-bridge/` with typed HTTP/WebSocket contracts. Bind to `127.0.0.1` only. Proxy it through the Next.js origin.

Default workspace root:

```text
/home/mirage/Workspace
```

Allow a safe development override within the repository or temporary test directory. Never default to the developer’s entire home directory.

## Required operations

- list/stat;
- create file;
- create directory;
- read/write safe text files;
- rename;
- copy;
- move;
- upload/download;
- search;
- move to Trash;
- restore from Trash;
- permanently delete from Trash only with confirmation;
- directory-change events.

## Path security

For every operation reject absolute paths, traversal, null bytes, escaped symlinks, and final targets outside the workspace root. Run as an unprivileged user. Do not expose general filesystem APIs.

## Files application

Implement:

- sidebar places;
- breadcrumbs/location field;
- icon and detailed-list views;
- selection and multi-selection where safe;
- create folder/file;
- rename;
- copy/move;
- Trash and restore;
- search;
- properties;
- open supported files in Documents;
- explicit conflict and permission states;
- keyboard alternatives and accessible context menus.

File operations from the UI must use the bridge, not browser-only mock state.

## Tests

Test all operations in an isolated temporary workspace, path traversal, symlink escape, name conflicts, Trash metadata, restore, permanent-delete confirmation, change events, and cleanup. Never run destructive tests against a real workspace.

## Browser verification

Create folders and files, rename/move/copy them, upload a synthetic document, open it in Documents, move it to Trash, restore it, and verify changes after reload. Inspect console/network failures.

## Definition of done

- [ ] Files performs real operations inside the sandbox root.
- [ ] No operation can escape the root.
- [ ] Trash is recoverable by default.
- [ ] File changes persist and emit events.
- [ ] Existing document import can consume selected workspace files.
- [ ] Security tests and production build pass.

Create a **Files and Bridge Walkthrough artifact** with API contracts, security evidence, screenshots, and handoff for prompt 02C.
