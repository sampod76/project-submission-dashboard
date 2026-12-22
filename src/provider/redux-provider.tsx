"use client";

import dynamic from "next/dynamic";

// Keep the store and session bootstrap browser-only, as before the upgrade.
const ReduxProvider = dynamic(() => import("./persisted-redux-provider"), { ssr: false });

export default ReduxProvider;
