/**
 * VehiCare: An Intelligent Multi-Vehicle Diagnostics and Repair Assistance System
 * Post-Development User Evaluation & Expert Diagnostic Accuracy Questionnaire Builder
 * (Google Apps Script — 6 Sections, 2 Roles: Vehicle Owner & Automotive Mechanic/Technician)
 *
 * HOW TO RUN:
 * 1. Open your Google Form:
 *    https://docs.google.com/forms/d/17EToqcRfZDka8waMFdDtZV4XjSNvWQdHJ-IVLxgjWag/edit
 * 2. Click the three-dot menu (⋮) in the top-right -> "Apps Script".
 * 3. Delete any default code, paste this entire script, and press Ctrl+S to save.
 * 4. Run `buildVehiCareForm` (▶) to build the complete 6-section branched form.
 * 5. Run `setupAnalysisSpreadsheet` (▶) to auto-link Google Sheets with live
 *    Frequency, Percentage, Weighted Mean, Construct Mean, and Verbal Interpretation formulas.
 */

var FORM_ID = '17EToqcRfZDka8waMFdDtZV4XjSNvWQdHJ-IVLxgjWag';

function buildVehiCareForm() {
  var form = FormApp.openById(FORM_ID);

  // Clear existing items so there are zero duplicates
  while (form.getItems().length > 0) {
    form.deleteItem(0);
  }

  // Privacy & general settings (RA 10173 compliant)
  form.setCollectEmail(false);
  form.setProgressBar(true);
  form.setShowLinkToRespondAgain(false);
  form.setConfirmationMessage(
    'Thank you for participating in the VehiCare Capstone Research Study! Your responses have been recorded confidentially.'
  );

  // =========================================================================
  // SECTION 1: Research Information & Informed Consent (RA 10173)
  // =========================================================================
  form.setTitle(
    'VehiCare: An Intelligent Multi-Vehicle Diagnostics and Repair Assistance System — Evaluation Questionnaire'
  );
  form.setDescription(
    'PARTICIPANT INFORMATION AND INFORMED CONSENT\n' +
    'Research Title: VehiCare: An Intelligent Multi-Vehicle Diagnostics and Repair Assistance System\n' +
    'Research Team: Manrique, P. A. P., Monton, M. C. L., Morgado, M. R. S., Nantes, J. C., & Obligar, A. G. M.\n' +
    'Institution: School of Computer Studies, Pinamalayan Maritime Foundation and Technological College, Inc.\n' +
    'Estimated Completion Time: 5–7 minutes\n\n' +
    'Purpose of the Study: This questionnaire forms part of our IT capstone research to evaluate the effectiveness, functionality, usability, reliability, efficiency, and overall user satisfaction of the VehiCare mobile application, and to assess its multimodal diagnostic accuracy.\n\n' +
    'Voluntary Participation & Data Privacy: Your participation is completely voluntary, and you may decline or withdraw at any time without penalty. No personally identifying details (name, home address, or phone number) are required. All responses are strictly confidential, used solely for academic research, and reported only in summarized form in accordance with the Data Privacy Act of 2012 (Republic Act No. 10173).\n\n' +
    'Inquiries: [Insert Contact Email]'
  );

  var q1 = form.addMultipleChoiceItem()
    .setTitle('Consent Confirmation: Do you voluntarily agree to participate in this study?')
    .setRequired(true);

  // =========================================================================
  // SECTION 2: Participant Role Selection (Router)
  // =========================================================================
  var sec2 = form.addPageBreakItem()
    .setTitle('Participant Role Selection')
    .setHelpText(
      'Please select the respondent group that applies to you. You will only be shown questions relevant to your role and hands-on testing experience.'
    );

  var q2 = form.addMultipleChoiceItem()
    .setTitle('Which participant group best describes your role in this evaluation?')
    .setRequired(true);

  // =========================================================================
  // SECTION 3: VEHICLE OWNER — Hands-On Testing Verification & Profile
  // =========================================================================
  var sec3 = form.addPageBreakItem()
    .setTitle('Vehicle Owner Evaluation — Hands-On Testing Verification')
    .setHelpText(
      'For vehicle owners (cars, motorcycles, bicycles) who personally operated the VehiCare mobile app. Before answering, please complete these 4 guided tasks:\n' +
      'Task 1: Access VehiCare (Sign Up/Login or Guest Mode) and add a vehicle profile.\n' +
      'Task 2: Submit a concern in Ask VehiCare (text + photo/audio/video) and review the AI result.\n' +
      'Task 3: Open a Repair/Maintenance Guide and view Vehicle Health / Smart Recommendations.\n' +
      'Task 4: Open Nearby Repair Shops to view nearby service locations.'
    );

  form.addMultipleChoiceItem()
    .setTitle('U1. Primary vehicle type tested in VehiCare')
    .setChoiceValues(['Car', 'Motorcycle', 'Bicycle'])
    .setRequired(true);

  var u2 = form.addMultipleChoiceItem()
    .setTitle('U2. Did you personally operate the VehiCare mobile application and complete Tasks 1–4 above?')
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('U3. Which input types did you test during AI diagnosis? (Select all that apply)')
    .setChoiceValues([
      'Text description',
      'Photo/Image',
      'Audio/Sound recording',
      'Video clip'
    ])
    .setRequired(true);

  // =========================================================================
  // SECTION 4: VEHICLE OWNER — Effectiveness & System Quality (SO5 & SO6)
  // =========================================================================
  var sec4 = form.addPageBreakItem()
    .setTitle('Vehicle Owner Evaluation — Effectiveness & System Quality (SO5 & SO6)')
    .setHelpText(
      'Rate your agreement with each statement based strictly on your hands-on experience using VehiCare.\n' +
      'Scale: 5 – Strongly Agree | 4 – Agree | 3 – Neutral | 2 – Disagree | 1 – Strongly Disagree'
    );

  var likertCols = [
    '5 – Strongly Agree',
    '4 – Agree',
    '3 – Neutral',
    '2 – Disagree',
    '1 – Strongly Disagree'
  ];

  form.addGridItem()
    .setTitle('Section D: Effectiveness in Diagnosis and Maintenance Decision-Making (SO5)')
    .setColumns(likertCols)
    .setRows([
      'D1. The diagnostic output clearly explains the possible causes of the reported vehicle issue.',
      'D2. The severity indicator (Low, Moderate, High, Critical) helps me assess the urgency of a vehicle issue.',
      'D3. The estimated repair costs in Philippine Pesos (PHP) help me prepare financially for servicing or repair.',
      'D4. The step-by-step repair and maintenance guides are understandable for a non-mechanic.',
      'D5. The Vehicle Health Score and smart recommendations help me track preventive maintenance needs.',
      'D6. The safety warnings and nearby repair shop recommendations help me decide when to consult a professional mechanic.'
    ])
    .setRequired(true);

  form.addGridItem()
    .setTitle('Section E-1: Functionality (SO6)')
    .setColumns(likertCols)
    .setRows([
      'E1. I can register and manage my vehicle profile accurately within the application.',
      'E2. I can submit vehicle symptoms using text and supported media attachments without difficulty.',
      'E3. The application provides relevant follow-up clarification when more symptom details are needed.',
      'E4. The application saves and displays my diagnostic and maintenance records accurately per vehicle.',
      'E5. The Nearby Repair Shops feature displays relevant service locations on the map and list.'
    ])
    .setRequired(true);

  form.addGridItem()
    .setTitle('Section E-2: Usability (SO6)')
    .setColumns(likertCols)
    .setRows([
      "E6. The application's menus and screens are easy to navigate without external assistance.",
      'E7. The on-screen labels, instructions, and diagnostic terms are easy to understand.',
      'E8. The visual layout and color contrast are readable during normal use.',
      'E9. Switching between different vehicles or sections in the app is straightforward.',
      'E10. The language support (English / Filipino / Taglish) makes the guidance accessible to me.'
    ])
    .setRequired(true);

  form.addGridItem()
    .setTitle('Section E-3: Reliability (SO6)')
    .setColumns(likertCols)
    .setRows([
      'E11. The application operated without unexpected crashes or freezes during my testing session.',
      'E12. The application displays clear messages when an input is incomplete, invalid, or out of scope.',
      'E13. Submitted vehicle records and diagnostic histories remained intact when I reopened screens.',
      'E14. The application behaves consistently across repeated actions during normal use.'
    ])
    .setRequired(true);

  form.addGridItem()
    .setTitle('Section E-4: Efficiency (SO6)')
    .setColumns(likertCols)
    .setRows([
      'E15. Screens and vehicle records load within an acceptable amount of time.',
      'E16. The AI diagnostic processing time is reasonable for the level of detail returned.',
      'E17. Loading indicators clearly inform me while the system is analyzing my vehicle concern.',
      'E18. I can complete a diagnostic inquiry in fewer steps compared to searching multiple websites manually.'
    ])
    .setRequired(true);

  // =========================================================================
  // SECTION 5: VEHICLE OWNER — Overall Satisfaction & Recommendations (SO6)
  // =========================================================================
  var sec5 = form.addPageBreakItem()
    .setTitle('Vehicle Owner Evaluation — Overall Satisfaction & Recommendations (SO6)')
    .setHelpText('Please rate your overall experience and share any suggestions to help improve VehiCare.');

  form.addMultipleChoiceItem()
    .setTitle('F1. How would you rate your overall satisfaction with the VehiCare mobile application?')
    .setChoiceValues([
      '5 – Excellent',
      '4 – Good',
      '3 – Average',
      '2 – Poor',
      '1 – Very Poor'
    ])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('F2. Would you recommend VehiCare to other car, motorcycle, or bicycle owners as a preliminary diagnostic assistant?')
    .setChoiceValues(['Yes', 'No'])
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('G1. Which part or feature of VehiCare was the most difficult or confusing to use, if any?')
    .setRequired(false);

  form.addParagraphTextItem()
    .setTitle('G2. What improvements, corrections, or additional features would you recommend for VehiCare?')
    .setRequired(false);

  // =========================================================================
  // SECTION 6: EXPERT MECHANIC — Diagnostic Accuracy Evaluation (SO4)
  // =========================================================================
  // setGoToPage(SUBMIT) on sec6 makes Section 5 (end of Vehicle Owner survey) submit!
  var sec6 = form.addPageBreakItem()
    .setTitle('Expert Mechanic Evaluation — Diagnostic Accuracy (SO4)')
    .setHelpText(
      'Aligned Objective 4: To assess the diagnostic accuracy of VehiCare in analyzing text, image, video, and sound inputs.\n' +
      'For automotive mechanics, motorcycle technicians, bicycle mechanics, and automotive instructors who evaluated standardized multimodal test cases.'
    )
    .setGoToPage(FormApp.PageNavigationType.SUBMIT);

  form.addMultipleChoiceItem()
    .setTitle('ME1. Automotive Specialization')
    .setChoiceValues([
      'Car Mechanic',
      'Motorcycle Technician',
      'Bicycle Mechanic',
      'Automotive Instructor'
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('ME2. Years of Automotive / Repair Experience')
    .setChoiceValues([
      '1–3 years',
      '4–7 years',
      '8–12 years',
      '13 years and above'
    ])
    .setRequired(true);

  form.addGridItem()
    .setTitle('Section M: Multimodal Diagnostic Accuracy Assessment (SO4)')
    .setColumns([
      '5 – Very Accurate',
      '4 – Accurate',
      '3 – Moderately Accurate',
      '2 – Inaccurate',
      '1 – Very Inaccurate'
    ])
    .setRows([
      'M1. Diagnostic accuracy of text-based symptom analysis',
      'M2. Diagnostic accuracy of image-based fault analysis',
      'M3. Diagnostic accuracy of sound/audio-based fault analysis',
      'M4. Diagnostic accuracy of video-based fault analysis',
      'M5. Appropriateness of DIY vs. Professional Mechanic safety recommendations',
      'M6. Overall technical soundness of VehiCare as a preliminary advisory tool'
    ])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('M7. Out-of-Scope Rejection Check: Did VehiCare appropriately reject non-vehicle / irrelevant test inputs?')
    .setChoiceValues(['Yes', 'Partially', 'No', 'Not Tested'])
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('M8. Expert Technical Remarks & Diagnostic Accuracy Recommendations')
    .setRequired(false);

  // =========================================================================
  // CONDITIONAL SECTION BRANCHING (Go to section based on answer)
  // =========================================================================
  q1.setChoices([
    q1.createChoice(
      'I have read and understood the information above and voluntarily agree to participate.',
      sec2
    ),
    q1.createChoice(
      'I do not wish to participate.',
      FormApp.PageNavigationType.SUBMIT
    )
  ]);

  q2.setChoices([
    q2.createChoice(
      'Vehicle Owner (Completed hands-on testing of the VehiCare mobile app)',
      sec3
    ),
    q2.createChoice(
      'Automotive Mechanic / Technician (Evaluated VehiCare multimodal diagnostic outputs)',
      sec6
    )
  ]);

  u2.setChoices([
    u2.createChoice('Yes', sec4),
    u2.createChoice('No', FormApp.PageNavigationType.SUBMIT)
  ]);

  Logger.log('SUCCESS: VehiCare Evaluation Questionnaire built with 6 sections and 2-role branching!');
}

// ===========================================================================
// PART 2: AUTO-SOLVING GOOGLE SHEETS ANALYSIS DASHBOARD (LIVE FORMULAS)
// ===========================================================================
function setupAnalysisSpreadsheet() {
  var form = FormApp.openById(FORM_ID);

  // Open existing linked spreadsheet or create & link a new one
  var ss = null;
  try {
    var existingDestId = form.getDestinationId();
    if (existingDestId) {
      ss = SpreadsheetApp.openById(existingDestId);
    }
  } catch (e) {}

  if (!ss) {
    ss = SpreadsheetApp.create('VehiCare Evaluation — Responses & Auto-Analysis');
    form.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
    SpreadsheetApp.flush();
    Utilities.sleep(1500);
  }

  // Remove old Pre-Dev / Admin tabs if present from a previous run
  ['Survey A - Pre-Dev Analysis', 'Survey D - Admin Portal', 'Survey B - Post-Dev Analysis', 'Instrument C - Expert Accuracy'].forEach(function(oldName) {
    var oldSh = ss.getSheetByName(oldName);
    if (oldSh && ss.getSheets().length > 1) {
      ss.deleteSheet(oldSh);
    }
  });

  // Locate linked responses sheet (works in English & Filipino locales)
  var respSheet = null;
  var allSheets = ss.getSheets();
  for (var i = 0; i < allSheets.length; i++) {
    if (allSheets[i].getFormUrl()) {
      respSheet = allSheets[i];
      break;
    }
  }
  if (!respSheet) respSheet = allSheets[0];

  var respName = respSheet.getName();
  var R = "'" + respName.replace(/'/g, "''") + "'";
  var lastCol = Math.max(respSheet.getLastColumn(), 1);
  var headers = respSheet.getRange(1, 1, 1, lastCol).getValues()[0];

  function colToLetter(colIdx1Based) {
    var letter = '';
    var temp = colIdx1Based;
    while (temp > 0) {
      var mod = (temp - 1) % 26;
      letter = String.fromCharCode(65 + mod) + letter;
      temp = Math.floor((temp - mod) / 26);
    }
    return letter;
  }

  function findCol(needle) {
    for (var c = 0; c < headers.length; c++) {
      if (String(headers[c] || '').indexOf(needle) !== -1) {
        return colToLetter(c + 1);
      }
    }
    return null;
  }

  function getOrResetSheet(name) {
    var sh = ss.getSheetByName(name);
    if (sh) {
      sh.clear();
    } else {
      sh = ss.insertSheet(name);
    }
    return sh;
  }

  function styleHeaderRow(sh, rowNum, numCols, bgHex) {
    sh.getRange(rowNum, 1, 1, numCols)
      .setFontWeight('bold')
      .setBackground(bgHex || '#1e3a5f')
      .setFontColor('#ffffff')
      .setHorizontalAlignment('center');
  }

  function styleSectionBanner(sh, rowNum, numCols, text) {
    sh.getRange(rowNum, 1).setValue(text);
    sh.getRange(rowNum, 1, 1, numCols)
      .merge()
      .setFontWeight('bold')
      .setFontSize(11)
      .setBackground('#e8eef5')
      .setFontColor('#1e3a5f');
  }

  function likertVerbalFormula(cellRef) {
    return '=IF(' + cellRef + '="","",IFS(' +
      cellRef + '>=4.21,"Strongly Agree",' +
      cellRef + '>=3.41,"Agree",' +
      cellRef + '>=2.61,"Neutral",' +
      cellRef + '>=1.81,"Disagree",' +
      'TRUE,"Strongly Disagree"))';
  }

  function ratingVerbalFormula(cellRef) {
    return '=IF(' + cellRef + '="","",IFS(' +
      cellRef + '>=4.21,"Excellent",' +
      cellRef + '>=3.41,"Good",' +
      cellRef + '>=2.61,"Average",' +
      cellRef + '>=1.81,"Poor",' +
      'TRUE,"Very Poor"))';
  }

  function accuracyVerbalFormula(cellRef) {
    return '=IF(' + cellRef + '="","",IFS(' +
      cellRef + '>=4.21,"Very Accurate",' +
      cellRef + '>=3.41,"Accurate",' +
      cellRef + '>=2.61,"Moderately Accurate",' +
      cellRef + '>=1.81,"Inaccurate",' +
      'TRUE,"Very Inaccurate"))';
  }

  function writeFreqBlock(sh, startRow, title, colNeedle, options, isMultiResponse) {
    var col = findCol(colNeedle);
    var r = startRow;
    styleSectionBanner(sh, r, 5, title + (isMultiResponse ? ' (Multiple-Response: % may exceed 100%)' : ''));
    r++;
    sh.getRange(r, 1, 1, 5).setValues([['Response Option', 'Frequency (f)', 'Percentage (%)', 'Rank', 'Source Column']]);
    styleHeaderRow(sh, r, 5, '#334155');
    r++;

    if (!col) {
      sh.getRange(r, 1).setValue('Column not found for: ' + colNeedle);
      return r + 2;
    }

    var firstDataRow = r;
    var lastDataRow = r + options.length - 1;
    var totalRow = lastDataRow + 1;
    var rangeStr = R + '!' + col + '$2:' + col;

    for (var i = 0; i < options.length; i++) {
      var opt = options[i];
      var escaped = opt.replace(/"/g, '""');
      var fFormula = isMultiResponse
        ? '=COUNTIF(' + rangeStr + ',"*' + escaped + '*")'
        : '=COUNTIF(' + rangeStr + ',"' + escaped + '")';
      var pctFormula = '=IFERROR(B' + r + '/$B$' + totalRow + ',0)';
      var rankFormula = '=IF($B$' + totalRow + '=0,"",RANK(B' + r + ',$B$' + firstDataRow + ':$B$' + lastDataRow + ',0))';
      sh.getRange(r, 1, 1, 5).setValues([[opt, fFormula, pctFormula, rankFormula, col]]);
      sh.getRange(r, 3).setNumberFormat('0.0%');
      r++;
    }

    var totalPct = isMultiResponse ? 'Multiple answers allowed' : '=IFERROR(SUM(C' + firstDataRow + ':C' + lastDataRow + '),0)';
    sh.getRange(totalRow, 1, 1, 5).setValues([[
      isMultiResponse ? 'Valid Respondents (N)' : 'Total Valid Responses (N)',
      '=COUNTA(' + rangeStr + ')',
      totalPct,
      '',
      col
    ]]);
    sh.getRange(totalRow, 1, 1, 5).setFontWeight('bold').setBackground('#f1f5f9');
    if (!isMultiResponse) sh.getRange(totalRow, 3).setNumberFormat('0.0%');
    return totalRow + 2;
  }

  function writeScaleBlock(sh, startRow, bannerTitle, items, scaleType) {
    var r = startRow;
    styleSectionBanner(sh, r, 10, bannerTitle);
    r++;
    sh.getRange(r, 1, 1, 10).setValues([[
      'Code', 'Statement / Criterion', '5', '4', '3', '2', '1',
      'Valid N', 'Weighted Mean', 'Verbal Interpretation'
    ]]);
    styleHeaderRow(sh, r, 10, '#1e3a5f');
    r++;

    var firstItemRow = r;
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var col = findCol(item.needle);
      if (!col) {
        sh.getRange(r, 1, 1, 2).setValues([[item.code, item.label + ' [Column not found]']]);
        r++;
        continue;
      }
      var rng = R + '!' + col + '$2:' + col;
      var wmCell = 'I' + r;
      var verbal = scaleType === 'accuracy'
        ? accuracyVerbalFormula(wmCell)
        : (scaleType === 'rating' ? ratingVerbalFormula(wmCell) : likertVerbalFormula(wmCell));

      sh.getRange(r, 1, 1, 10).setValues([[
        item.code,
        item.label,
        '=COUNTIF(' + rng + ',"5*")',
        '=COUNTIF(' + rng + ',"4*")',
        '=COUNTIF(' + rng + ',"3*")',
        '=COUNTIF(' + rng + ',"2*")',
        '=COUNTIF(' + rng + ',"1*")',
        '=SUM(C' + r + ':G' + r + ')',
        '=IFERROR((C' + r + '*5+D' + r + '*4+E' + r + '*3+F' + r + '*2+G' + r + '*1)/H' + r + ',"")',
        verbal
      ]]);
      sh.getRange(r, 9).setNumberFormat('0.00');
      r++;
    }

    var lastItemRow = r - 1;
    if (items.length > 1) {
      var overallCell = 'I' + r;
      var overallVerbal = scaleType === 'accuracy'
        ? accuracyVerbalFormula(overallCell)
        : likertVerbalFormula(overallCell);
      sh.getRange(r, 1, 1, 10).setValues([[
        'OVERALL',
        'Overall Construct Mean (' + items[0].code + '–' + items[items.length - 1].code + ')',
        '', '', '', '', '',
        '=IFERROR(AVERAGE(H' + firstItemRow + ':H' + lastItemRow + '),"")',
        '=IFERROR(AVERAGE(I' + firstItemRow + ':I' + lastItemRow + '),"")',
        overallVerbal
      ]]);
      sh.getRange(r, 1, 1, 10).setFontWeight('bold').setBackground('#e2e8f0');
      sh.getRange(r, 8).setNumberFormat('0');
      sh.getRange(r, 9).setNumberFormat('0.00');
      r++;
    }
    return r + 1;
  }

  // =========================================================================
  // TAB 1: Vehicle Owner Evaluation — Auto-Analysis (SO5 & SO6)
  // =========================================================================
  var shU = getOrResetSheet('User Evaluation - Analysis');
  var rU = 1;
  shU.getRange(rU, 1).setValue('VEHICLE OWNER EVALUATION — AUTO-ANALYSIS (SO5 & SO6)')
    .setFontWeight('bold').setFontSize(13);
  rU += 2;

  rU = writeFreqBlock(shU, rU, 'U1. Primary Vehicle Type Tested', 'U1.', ['Car', 'Motorcycle', 'Bicycle'], false);
  rU = writeFreqBlock(shU, rU, 'U2. Completed Hands-On Tasks 1–4', 'U2.', ['Yes', 'No'], false);
  rU = writeFreqBlock(shU, rU, 'U3. Input Types Tested During AI Diagnosis', 'U3.',
    ['Text description', 'Photo/Image', 'Audio/Sound recording', 'Video clip'], true);

  rU = writeScaleBlock(shU, rU, 'SECTION D: EFFECTIVENESS IN DIAGNOSIS & MAINTENANCE DECISION-MAKING (SO5)', [
    { code: 'D1', needle: '[D1.', label: 'Diagnostic output clearly explains possible causes' },
    { code: 'D2', needle: '[D2.', label: 'Severity indicator helps assess urgency' },
    { code: 'D3', needle: '[D3.', label: 'PHP repair cost estimates help prepare financially' },
    { code: 'D4', needle: '[D4.', label: 'Step-by-step repair/maintenance guides are understandable' },
    { code: 'D5', needle: '[D5.', label: 'Vehicle Health Score & smart tips help track preventive maintenance' },
    { code: 'D6', needle: '[D6.', label: 'Safety warnings & nearby shop referrals support mechanic consultation' }
  ], 'likert');

  rU = writeScaleBlock(shU, rU, 'SECTION E-1: FUNCTIONALITY (SO6)', [
    { code: 'E1', needle: '[E1.', label: 'Register and manage vehicle profile accurately' },
    { code: 'E2', needle: '[E2.', label: 'Submit symptoms using text and media without difficulty' },
    { code: 'E3', needle: '[E3.', label: 'Provides relevant follow-up clarification when needed' },
    { code: 'E4', needle: '[E4.', label: 'Saves and displays diagnostic and maintenance records per vehicle' },
    { code: 'E5', needle: '[E5.', label: 'Nearby Repair Shops displays relevant service locations' }
  ], 'likert');

  rU = writeScaleBlock(shU, rU, 'SECTION E-2: USABILITY (SO6)', [
    { code: 'E6', needle: '[E6.', label: 'Menus and screens are easy to navigate without assistance' },
    { code: 'E7', needle: '[E7.', label: 'On-screen labels, instructions, and diagnostic terms are clear' },
    { code: 'E8', needle: '[E8.', label: 'Visual layout and color contrast are readable during normal use' },
    { code: 'E9', needle: '[E9.', label: 'Switching between vehicles or sections is straightforward' },
    { code: 'E10', needle: '[E10.', label: 'English / Filipino / Taglish support makes guidance accessible' }
  ], 'likert');

  rU = writeScaleBlock(shU, rU, 'SECTION E-3: RELIABILITY (SO6)', [
    { code: 'E11', needle: '[E11.', label: 'Operated without unexpected crashes or freezes during testing' },
    { code: 'E12', needle: '[E12.', label: 'Clear messages for incomplete, invalid, or out-of-scope inputs' },
    { code: 'E13', needle: '[E13.', label: 'Submitted records and histories remained intact on reopen' },
    { code: 'E14', needle: '[E14.', label: 'Behaves consistently across repeated actions during normal use' }
  ], 'likert');

  rU = writeScaleBlock(shU, rU, 'SECTION E-4: EFFICIENCY (SO6)', [
    { code: 'E15', needle: '[E15.', label: 'Screens and vehicle records load within acceptable time' },
    { code: 'E16', needle: '[E16.', label: 'AI diagnostic processing time is reasonable for detail returned' },
    { code: 'E17', needle: '[E17.', label: 'Loading indicators clearly inform user during AI analysis' },
    { code: 'E18', needle: '[E18.', label: 'Completes inquiry in fewer steps than manual web searches' }
  ], 'likert');

  rU = writeScaleBlock(shU, rU, 'SECTION F: OVERALL USER SATISFACTION QUALITY RATING (SO6 — 5=Excellent to 1=Very Poor)', [
    { code: 'F1', needle: 'F1.', label: 'Overall satisfaction rating with VehiCare mobile application' }
  ], 'rating');

  rU = writeFreqBlock(shU, rU, 'F2. Would Recommend VehiCare as a Preliminary Diagnostic Assistant', 'F2.', ['Yes', 'No'], false);

  var colG1 = findCol('G1.');
  var colG2 = findCol('G2.');
  styleSectionBanner(shU, rU, 10, 'SECTION G: OPEN-ENDED RESPONSES FOR THEMATIC ANALYSIS (Do NOT convert to Weighted Mean)');
  rU++;
  shU.getRange(rU, 1, 1, 4).setValues([['G1. Most Difficult / Confusing Part', 'Assigned Theme (G1)', 'G2. Recommended Improvements', 'Assigned Theme (G2)']]);
  styleHeaderRow(shU, rU, 4, '#334155');
  rU++;
  if (colG1) shU.getRange(rU, 1).setFormula('=IFERROR(FILTER(' + R + '!' + colG1 + '2:' + colG1 + ',' + R + '!' + colG1 + '2:' + colG1 + '<>""),"No responses yet")');
  if (colG2) shU.getRange(rU, 3).setFormula('=IFERROR(FILTER(' + R + '!' + colG2 + '2:' + colG2 + ',' + R + '!' + colG2 + '2:' + colG2 + '<>""),"No responses yet")');

  shU.setColumnWidth(1, 150);
  shU.setColumnWidth(2, 420);
  shU.setColumnWidths(3, 5, 55);
  shU.setColumnWidth(8, 80);
  shU.setColumnWidth(9, 110);
  shU.setColumnWidth(10, 150);

  // =========================================================================
  // TAB 2: Expert Mechanic Accuracy — Auto-Analysis (SO4)
  // =========================================================================
  var shM = getOrResetSheet('Mechanic Accuracy - Analysis');
  var rM = 1;
  shM.getRange(rM, 1).setValue('EXPERT MECHANIC DIAGNOSTIC ACCURACY — AUTO-ANALYSIS (SO4)')
    .setFontWeight('bold').setFontSize(13);
  rM += 2;

  rM = writeFreqBlock(shM, rM, 'ME1. Automotive Specialization', 'ME1.',
    ['Car Mechanic', 'Motorcycle Technician', 'Bicycle Mechanic', 'Automotive Instructor'], false);
  rM = writeFreqBlock(shM, rM, 'ME2. Years of Experience', 'ME2.',
    ['1–3 years', '4–7 years', '8–12 years', '13 years and above'], false);

  rM = writeScaleBlock(shM, rM, 'SECTION M: MULTIMODAL DIAGNOSTIC ACCURACY ASSESSMENT (SO4 — 5=Very Accurate to 1=Very Inaccurate)', [
    { code: 'M1', needle: '[M1.', label: 'Text-based symptom analysis accuracy' },
    { code: 'M2', needle: '[M2.', label: 'Image-based fault analysis accuracy' },
    { code: 'M3', needle: '[M3.', label: 'Sound/audio-based fault analysis accuracy' },
    { code: 'M4', needle: '[M4.', label: 'Video-based fault analysis accuracy' },
    { code: 'M5', needle: '[M5.', label: 'Appropriateness of DIY vs. Professional Mechanic safety referrals' },
    { code: 'M6', needle: '[M6.', label: 'Overall technical soundness as a preliminary advisory tool' }
  ], 'accuracy');

  rM = writeFreqBlock(shM, rM, 'M7. Out-of-Scope Rejection Check', 'M7.', ['Yes', 'Partially', 'No', 'Not Tested'], false);

  var colM8 = findCol('M8.');
  styleSectionBanner(shM, rM, 10, 'M8: EXPERT TECHNICAL REMARKS FOR THEMATIC ANALYSIS');
  rM++;
  shM.getRange(rM, 1, 1, 2).setValues([['M8. Expert Technical Remarks', 'Assigned Theme']]);
  styleHeaderRow(shM, rM, 2, '#334155');
  rM++;
  if (colM8) shM.getRange(rM, 1).setFormula('=IFERROR(FILTER(' + R + '!' + colM8 + '2:' + colM8 + ',' + R + '!' + colM8 + '2:' + colM8 + '<>""),"No responses yet")');

  shM.setColumnWidth(1, 180);
  shM.setColumnWidth(2, 420);
  shM.setColumnWidths(3, 5, 55);
  shM.setColumnWidth(8, 80);
  shM.setColumnWidth(9, 110);
  shM.setColumnWidth(10, 160);

  Logger.log('SUCCESS! Auto-Analysis Google Sheet URL: ' + ss.getUrl());
}
