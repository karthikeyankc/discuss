// Discuss, a self-hosted comment system.
// Copyright (C) 2026 Karthikeyan KC
//
// This program is free software: you can redistribute it and/or modify it under
// the terms of the GNU Affero General Public License as published by the Free
// Software Foundation, version 3 only. It is distributed WITHOUT ANY WARRANTY.
// See the LICENSE and NOTICE files at the root of this repository.

import { PORT, HOST } from './config.js';
import db from './db/index.js';
import { createApp } from './app.js';
import { loadPlugins } from './lib/plugins/registry.js';
import { createPluginHost, setPluginHost } from './lib/plugins/host.js';
import { resumeRerenders } from './lib/plugins/rerender.js';
import { sweepRequestData } from './lib/moderation.js';
import { createFirstAdmin } from './lib/first-admin.js';

const firstAdmin = await createFirstAdmin(db, process.env);
if (firstAdmin.problem) {
    console.error(`FATAL: ${firstAdmin.problem}`);
    process.exit(1);
}
if (firstAdmin.created) {
    console.log(`Created the admin ${firstAdmin.created}. You can remove ADMIN_PASSWORD from the environment now.`);
}

// Plugins load before the server takes requests, so the first comment already uses them.
const pluginHost = createPluginHost(db, await loadPlugins());
setPluginHost(pluginHost);
resumeRerenders(db);
sweepRequestData(db);
setInterval(() => sweepRequestData(db), 24 * 60 * 60 * 1000).unref();

const app = createApp(db);

// Express 5 hands a failed listen, such as a port already in use, to this callback.
app.listen(PORT, HOST, (err) => {
    if (err) {
        console.error(`FATAL: Discuss couldn't listen on ${HOST}:${PORT}: ${err.message}`);
        process.exit(1);
    }
    console.log(`Discuss server running on http://${HOST}:${PORT}`);
});

// Close the database on shutdown, so SQLite folds the -wal file into the
// database file and a copy of that file alone is complete.
for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, async () => {
        await pluginHost.dispose();
        db.close();
        process.exit(0);
    });
}
