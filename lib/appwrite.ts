"use client";

import { Client, Account, TablesDB, Storage } from "appwrite";

export const APPWRITE_ENDPOINT = "https://sgp.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID = "6a7c6f92002711d3feb0";
export const DATABASE_ID = "mystuffsbetter";
export const BINDERS_TABLE_ID = "binders";
export const CARDS_TABLE_ID = "cards";
export const CARD_IMAGES_BUCKET_ID = "card-images";

const client = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const tablesDB = new TablesDB(client);
export const storage = new Storage(client);
export { ID, Query, Permission, Role } from "appwrite";
