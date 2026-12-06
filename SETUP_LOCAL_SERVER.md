# Local Server & SQL Anywhere 11 Configuration Guide

This guide provides step-by-step instructions to deploy this **Retail Inventory & ERP System** on a local server (Windows / Linux) within your local area network (LAN) and connect it to a **Sybase / SAP SQL Anywhere 11** database engine.

---

## 1. System Requirements & Architecture

- **Operating System:** Windows Server / Windows 10/11 or Linux
- **Node.js Environment:** Node.js v18.x or v20.x+ & npm
- **Database Engine:** SAP / Sybase SQL Anywhere 11 (Version 11.0.1 or higher)
- **Network Ports:**
  - Port `3000`: Web ERP Application (HTTP)
  - Port `2638`: SQL Anywhere 11 Database Engine (TCP/IP default)

---

## 2. Project Installation & Setup on Local Server

### Step 2.1: Clone or Copy Project Files
Place the project folder on your server (e.g., `C:\ERP_Application` or `/var/www/erp`).

### Step 2.2: Install Node Dependencies
Open a command prompt (or terminal) inside the project folder:
```bash
npm install
```

### Step 2.3: Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit `.env` to set your local server ports and database parameters:
```env
PORT=3000
HOST="0.0.0.0"

# SQL Anywhere 11 Connection Settings
DB_HOST="127.0.0.1"
DB_PORT=2638
DB_SERVER_NAME="SA11_ERP_SERVER"
DB_NAME="retail_erp"
DB_USER="DBA"
DB_PASSWORD="sql"
DB_ODBC_DSN="SQLAnywhere_RetailERP"
DB_CONNECTION_STRING="UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp;HOST=127.0.0.1:2638"
```

---

## 3. SQL Anywhere 11 Database Setup

### Step 3.1: Create a New Database File (`dbinit`)
Open the **SQL Anywhere 11 Command Prompt** as Administrator:
```cmd
mkdir C:\ERP_Data
cd C:\ERP_Data

dbinit -b -z UTF-8 -p 4096 -k "C:\ERP_Data\retail_erp.db"
```
- `-b`: Enforces blank padding for ANSI compliance
- `-z UTF-8`: Configures UTF-8 encoding for multi-currency & language support
- `-p 4096`: Sets page size to 4KB for optimal transactional performance

---

### Step 3.2: Start the SQL Anywhere 11 Database Server Engine (`dbsrv11`)

#### For Testing (Console Window):
```cmd
dbsrv11 -n SA11_ERP_SERVER -x tcpip(ServerPort=2638) "C:\ERP_Data\retail_erp.db"
```

#### For Production (Install as an Automatic Windows Service using `dbsvc`):
```cmd
dbsvc -as -s "automatic" -t "network" -w SA11_ERP_Service dbsrv11 -n SA11_ERP_SERVER -x tcpip(ServerPort=2638) "C:\ERP_Data\retail_erp.db"
```
This ensures the database starts automatically whenever the server boots.

---

### Step 3.3: Execute the Complete Schema Script (`dbisql`)

You can run the schema either via **Sybase Central** or via **Interactive SQL (dbisql)**:

```cmd
dbisql -c "UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp" READ "C:\ERP_Application\src\services\sql_anywhere_11_retail_erp_schema_complete.sql"
```
*(You can also open the SQL Schema tab in the ERP UI, click "Download .SQL Script", and execute it directly in Interactive SQL)*.

This initializes:
- All tables (`Chart`, `ItemInformation`, `SaleInvoiceHeader`, `SaleInvoiceDetail`, `PurchaseHeader`, `Voucher`, `Location`, etc.)
- Domain types, primary keys, and foreign keys
- Triggers for automatic inventory deduction and addition
- Reporting Views (`vw_StockRegister`, `vw_ItemLedgerMovements`, `vw_ItemProfitAnalysis`, `vw_TrialBalance6Column`)
- Stored Procedures (`sp_GetStockRegister`, `sp_GetItemLedger`)

---

## 4. Configuring the Database Connection

There are two primary ways to connect the ERP backend to SQL Anywhere 11:

### Method A: Direct TCP/IP Connection String (Recommended)
You do not need to register a DSN on each computer. Use the connection string:
```text
UID=DBA;PWD=sql;ENG=SA11_ERP_SERVER;DBN=retail_erp;HOST=127.0.0.1:2638
```
- `UID`: Database username (`DBA` or custom user e.g. `saller`)
- `PWD`: Database password (`sql` or your secure password)
- `ENG`: Server engine name specified when launching `dbsrv11` (`-n SA11_ERP_SERVER`)
- `DBN`: Database name (`retail_erp`)
- `HOST`: IP address of the database server and TCP port (e.g. `127.0.0.1:2638` or `192.168.1.100:2638`)

---

### Method B: Windows ODBC System DSN
1. On your Windows Server, open **ODBC Data Source Administrator** (`odbcad32.exe`).
   *(Use 64-bit for 64-bit Node, or 32-bit if running 32-bit drivers)*.
2. Select the **System DSN** tab and click **Add...**.
3. Select **SQL Anywhere 11**.
4. Configure the tabs:
   - **ODBC**: Data Source Name: `SQLAnywhere_RetailERP`
   - **Login**: User ID: `DBA`, Password: `sql`
   - **Database**: Server name: `SA11_ERP_SERVER`, Database name: `retail_erp`
   - **Network**: Check TCP/IP, Host: `127.0.0.1:2638`
5. Click **Test Connection**. You should receive: *"Connection successful"*.

---

## 5. Running the Application on Local Server

### Development / Testing:
```bash
npm run dev
```
The app will be accessible locally at `http://localhost:3000`.

### Production Deployment:
1. Build the optimized production bundle:
   ```bash
   npm run build
   ```
2. Serve using a Node.js process manager like **PM2**:
   ```bash
   npm install -g pm2
   pm2 start npm --name "retail-erp" -- run dev
   pm2 save
   pm2 startup
   ```
3. Alternatively, you can host the `dist/` folder behind **Nginx**, **Apache**, or **Microsoft IIS** on your Windows Server.

---

## 6. Accessing from Client Workstations on LAN

To allow cashiers, storekeepers, and accountants to open the ERP from other computers:

1. **Find your Server IP Address**:
   Run `ipconfig` (Windows) or `ip addr` (Linux) to find your LAN IP (e.g., `192.168.1.50`).
2. **Open Firewall Ports**:
   - In Windows Defender Firewall with Advanced Security:
     - Allow Inbound Rule for Port `3000` (Web Access).
     - Allow Inbound Rule for Port `2638` (SQL Anywhere TCP/IP).
3. **Open Browser on Any Terminal**:
   Workstations on the same local network can access the ERP via:
   ```text
   http://192.168.1.50:3000
   ```

---

## 7. Common Troubleshooting & Error Resolution

| Error / Issue | Root Cause | Solution |
| :--- | :--- | :--- |
| **Error -100: Database server not found** | `dbsrv11` engine is not running or the engine name (`ENG`) does not match. | Verify `dbsrv11` is running with `-n SA11_ERP_SERVER`. Check that port 2638 is not blocked. |
| **Error -103: Invalid user ID or password** | Default credentials (`DBA`/`sql`) were modified or entered incorrectly. | Verify username and password in `.env` / connection string. |
| **Error -83: Specified database not found** | Database file was not loaded by `dbsrv11`. | Check that the database name matches `DBN=retail_erp`. |
| **Workstation cannot load `http://192.168.1.X:3000`** | Windows Firewall is blocking incoming connections on port 3000. | Add an Inbound Firewall Rule for TCP port 3000 on the host server. |
| **Port 3000 already in use** | Another service is using port 3000. | Change `PORT=3001` or another open port in `.env` and `package.json`. |
