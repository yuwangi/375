const XLSX = require('xlsx');
const path = require('path');

// 1. Data Source File (File A) - Contains the master data
const dataA = [
    { "ID": "1001", "Name": "Alice", "Phone": "13800138000", "Email": "alice@example.com", "Dept": "HR" },
    { "ID": "1002", "Name": "Bob",   "Phone": "13900139000", "Email": "bob@example.com",   "Dept": "IT" },
    { "ID": "1003", "Name": "Charlie", "Phone": "13700137000", "Email": "charlie@example.com", "Dept": "Sales" },
    { "ID": "1005", "Name": "David", "Phone": "13600136000", "Email": "david@example.com", "Dept": "Marketing" }
];

// 2. Target File (File B) - Needs supplementation (Phone, Email)
const dataB = [
    { "ID": "1001", "Name": "Alice", "Phone": "", "Email": "", "Status": "Active" },
    { "ID": "1003", "Name": "Charlie", "Phone": "", "Email": "", "Status": "Inactive" },
    { "ID": "1004", "Name": "Eve", "Phone": "", "Email": "", "Status": "Active" }, // Unmatched
    { "ID": "1002", "Name": "Bob (Manager)", "Phone": "", "Email": "", "Status": "Active" } // Fuzzy match candidate if using Name, exact if using ID
];

// Create Workbooks
const wbA = XLSX.utils.book_new();
const wsA = XLSX.utils.json_to_sheet(dataA);
XLSX.utils.book_append_sheet(wbA, wsA, "SourceData");

const wbB = XLSX.utils.book_new();
const wsB = XLSX.utils.json_to_sheet(dataB);
XLSX.utils.book_append_sheet(wbB, wsB, "TargetData");

// Write Files
const fileA = path.join(__dirname, 'Test_Source_File_A.xlsx');
const fileB = path.join(__dirname, 'Test_Target_File_B.xlsx');

XLSX.writeFile(wbA, fileA);
XLSX.writeFile(wbB, fileB);

console.log(`Generated test files:\n1. ${fileA}\n2. ${fileB}`);
