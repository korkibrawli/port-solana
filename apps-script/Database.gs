/**
 * PORT SOLANA database setup and private helpers.
 *
 * The spreadsheet is private to the script owner. Browser clients never
 * receive the spreadsheet ID or direct spreadsheet access.
 */

const PS_SHEETS = Object.freeze({
  Users: [
    "userId", "username", "usernameKey", "createdAt",
    "passwordSalt", "passwordHash", "status", "sessionVersion"
  ],
  PlayerSaves: [
    "userId", "snapshotJson", "updatedAt", "revision"
  ],
  Ledger: [
    "transactionId", "userId", "type", "amount",
    "description", "createdAt"
  ],
  Ownership: [
    "ownershipId", "userId", "itemType", "itemId",
    "dataJson", "createdAt"
  ],
  Achievements: [
    "userId", "achievementId", "unlockedAt", "metadataJson"
  ]
});

function psSetupDatabase_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);

  try {
    const properties = PropertiesService.getScriptProperties();
    let spreadsheetId = properties.getProperty("PORT_SOLANA_DB_ID");
    let spreadsheet;

    if (spreadsheetId) {
      spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    } else {
      spreadsheet = SpreadsheetApp.create("PORT SOLANA — Player Database");
      spreadsheetId = spreadsheet.getId();
      properties.setProperty("PORT_SOLANA_DB_ID", spreadsheetId);

      const firstSheet = spreadsheet.getSheets()[0];
      firstSheet.setName("Users");
    }

    Object.keys(PS_SHEETS).forEach(function (name) {
      psEnsureSheet_(spreadsheet, name, PS_SHEETS[name]);
    });

    return {
      ok: true,
      spreadsheetUrl: spreadsheet.getUrl(),
      sheetNames: Object.keys(PS_SHEETS)
    };
  } finally {
    lock.releaseLock();
  }
}

function psGetDatabase_() {
  const id = PropertiesService.getScriptProperties()
    .getProperty("PORT_SOLANA_DB_ID");

  if (!id) {
    throw new Error(
      "The PORT SOLANA database has not been created. Run setupPortSolanaDatabase from the Apps Script editor."
    );
  }

  return SpreadsheetApp.openById(id);
}

function psGetSheet_(name) {
  const spreadsheet = psGetDatabase_();
  const sheet = spreadsheet.getSheetByName(name);

  if (!sheet) {
    throw new Error("Database sheet is missing: " + name);
  }

  return sheet;
}

function psEnsureSheet_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
    sheet.autoResizeColumns(1, headers.length);
    return;
  }

  const existing = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
  const matches = headers.every(function (header, index) {
    return String(existing[index] || "") === header;
  });

  if (!matches) {
    throw new Error(
      "The header row in " + name + " does not match the expected schema. Do not overwrite existing data."
    );
  }
}

function psFindUserByKey_(usernameKey) {
  const sheet = psGetSheet_("Users");
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const values = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  for (let index = 0; index < values.length; index++) {
    if (String(values[index][2]) === usernameKey) {
      return {
        row: index + 2,
        values: values[index]
      };
    }
  }
  return null;
}

function psFindUserById_(userId) {
  const sheet = psGetSheet_("Users");
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;

  const values = sheet.getRange(2, 1, lastRow - 1, 8).getValues();
  for (let index = 0; index < values.length; index++) {
    if (String(values[index][0]) === userId) {
      return {
        row: index + 2,
        values: values[index]
      };
    }
  }
  return null;
}

function psPublicProfile_(userRow) {
  const row = userRow.values;
  return {
    userId: String(row[0]),
    username: String(row[1]),
    createdAt: String(row[3]),
    status: String(row[6])
  };
}
