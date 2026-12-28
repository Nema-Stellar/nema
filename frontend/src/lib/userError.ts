import en from "../../messages/en.json";

export type UserErrorKey = keyof typeof en.txErrors;

/** An error the user can act on. `key` picks the translation; `message` stays English for logs. */
export class UserError extends Error {
  constructor(readonly key: UserErrorKey) {
    super(en.txErrors[key]);
  }
}
