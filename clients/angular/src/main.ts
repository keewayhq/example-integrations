import { provideBrowserGlobalErrorListeners } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { Shop } from "./app/shop";

bootstrapApplication(Shop, { providers: [provideBrowserGlobalErrorListeners()] }).catch((err) => console.error(err));
