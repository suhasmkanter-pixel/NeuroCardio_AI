import { Client } from "@gradio/client";

let clientPromise;

export function getClient() {
    if (!clientPromise) {
        clientPromise = Client.connect("suhasmkanter/brain_tumor");
    }
    return clientPromise;
}
