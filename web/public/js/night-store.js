let connection;
function database() {
    if (!connection)
        connection = new Promise((resolve, reject) => {
            const request = indexedDB.open("217-private-nights", 1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore("episodes", { keyPath: "id" });
                request.result.createObjectStore("recordings");
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    return connection;
}
async function get(store, id) {
    const db = await database();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(store);
        const object = tx.objectStore(store);
        const query = id === undefined ? object.getAll() : object.get(id);
        query.onsuccess = () => resolve(query.result);
        query.onerror = () => reject(query.error);
    });
}
async function put(store, value, id) {
    const db = await database();
    await new Promise((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value, id);
        tx.oncomplete = () => resolve();
        tx.onabort = tx.onerror = () => reject(tx.error);
    });
}
export const episode = (id) => get("episodes", id);
export const recording = (id) => get("recordings", id);
export const saveEpisode = (e) => put("episodes", e);
export const saveRecording = (id, b) => put("recordings", b, id);
export async function nights() {
    return (await get("episodes")).sort((a, b) => b.created - a.created);
}
export async function recordedIds() {
    const db = await database();
    return new Promise((ok, fail) => {
        const request = db.transaction("recordings").objectStore("recordings").getAllKeys();
        request.onsuccess = () => ok(new Set(request.result.map(String)));
        request.onerror = () => fail(request.error);
    });
}
