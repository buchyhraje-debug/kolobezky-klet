// public/js/state.js

let currentUser = null;
let currentUserRole = null;
let currentView = 'dashboard';
let isDragging = false; 
let signaturePadInstance = null;
let currentVydatOrderId = null;
let currentVratitOrderId = null;
let currentVraceneKody = []; 
let globalFlotila = []; 

function getLocalISODate(date = new Date()) {
    const tzOffset = date.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(date.getTime() - tzOffset)).toISOString().slice(0, -1);
    return localISOTime.split('T')[0];
}

let basePlanDate = getLocalISODate();
let currentPlanDate = basePlanDate;
let baseDenniDate = getLocalISODate();
let currentDenniPrehledDate = baseDenniDate;
let currentDochazkaDate = new Date().toLocaleDateString('cs-CZ'); 
let currentMatrixStartDate = getLocalISODate();
let matrixDeleteMode = false;
let matrixShowAddRow = false;
let currentCenikType = 'dospele';

let databazeObjednavek = [];
let databazeKVyzvednuti = [];
let databazeHistorie = [];
let databazeSmen = [];
let databazePlanovani = [];
let databazeUzivatelu = [];
let databazeAudit = [];
let manualMatrixOverrides = {}; 
let cenikDospele = 240, cenikStredni = 240, cenikDetske = 190, cenikVyvoz2 = 240, cenikVyvoz3 = 220, cenikVyvoz4 = 190, cenikVyvoz5 = 160;

let kapacitaFlotily = { dospela: 0, stredni: 0, detska: 0 };
let dismissedAlerts = new Set(); 

let currentOrderFilterText = '';
let currentOrderFilterDate = '';
let currentPlanFilterText = ''; 
let detailModalOrderId = null;
let currentEditPromo = false; 

let sseConnection = null;
let universalScanner = null;
let universalScannerMode = null; 
let universalScannerOrderId = null;
let universalScannedCodes = [];
let isScanningProcess = false;