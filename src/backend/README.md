# Backend

Despite the name, this code runs in Electron's renderer process. It stores image and tag data in IndexedDB; `backend.ts` is the API to it.

The split mirrors a web app's back end and front end, so the database could be swapped more easily. It is not built to fetch large numbers of items fast.
