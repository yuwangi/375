const XLSX = require('xlsx');
const _ = require('lodash');
const path = require('path');

async function test() {
    const fileA = 'Test_Source_File_A.xlsx';
    const fileB = 'Test_Target_File_B.xlsx';
    const mainKey = 'ID';
    // simulating user selecting ALL columns including existing ones
    const targetCols = ['ID', 'Name', 'Phone', 'Email', 'Dept']; 

    console.log(`Loading ${fileA}...`);
    const wbA = XLSX.readFile(fileA);
    const dataA = XLSX.utils.sheet_to_json(wbA.Sheets[wbA.SheetNames[0]]);
    console.log('Sample A[0]:', dataA[0]);

    console.log(`Loading ${fileB}...`);
    const wbB = XLSX.readFile(fileB);
    const dataB = XLSX.utils.sheet_to_json(wbB.Sheets[wbB.SheetNames[0]]);
    console.log('Sample B[0]:', dataB[0]);

    const keyedA = _.keyBy(dataA, mainKey);
    console.log(`KeyedA keys: ${Object.keys(keyedA).slice(0, 5)}`);

    let successCount = 0;
    const resultData = dataB.map(rowB => {
        let match = keyedA[rowB[mainKey]];
        
        // Logic from main.js
        if (!match && rowB[mainKey] !== undefined) {
             match = keyedA[String(rowB[mainKey])] || keyedA[Number(rowB[mainKey])];
        }

        if (match) {
            successCount++;
            targetCols.forEach(col => {
                const val = match[col];
                // console.log(`  Matching ${col}: A[${val}] -> B`);
                rowB[col] = val || null;
            });
        } else {
             targetCols.forEach(col => {
                rowB[col] = null;
            });
        }
        return rowB;
    });

    console.log(`Success Count: ${successCount} / ${dataB.length}`);
    console.log('Result Sample [0]:', resultData[0]);
}

test();
