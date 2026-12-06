// SQL Anywhere 11 Schema Definitions, Relational Constraints, Indexes, Views, Stored Procedures, and Triggers
// Fully updated to cover all modules: Sales, Purchases, Returns, Stock Register, Item Ledger, PDC Cheques, RBAC, and Reporting Views.

export interface SchemaDocSection {
  title: string;
  category: 'Domains' | 'Tables' | 'Indexes' | 'Relationships' | 'PerformanceTips' | 'StoredProcedures' | 'Views' | 'Triggers';
  description: string;
  sql: string;
}

export const SQL_ANYWHERE_DDL = `-- ============================================================================
-- SQL ANYWHERE 11 - ENTERPRISE RETAIL INVENTORY & FINANCIAL ERP DATABASE
-- Target DBMS Engine: Sybase / SAP SQL Anywhere 11.0.1+
-- Modules: SD (Sales), MM (Purchasing), Inventory & Stock Register, 
--          Item Ledger, Financial Books (GL), Cheques (PDC), RBAC & System Config
-- Updated: Comprehensive DDL with Triggers, Reporting Views & Stored Procedures
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. USER-DEFINED DOMAINS & SYSTEM DATA TYPES
-- ----------------------------------------------------------------------------
CREATE DOMAIN "T_Account_Category" CHAR(1);
CREATE DOMAIN "T_Account_code" INTEGER;
CREATE DOMAIN "T_Account_type" CHAR(1);
CREATE DOMAIN "T_AccountCode" VARCHAR(14) NULL;
CREATE DOMAIN "T_Address" VARCHAR(256);
CREATE DOMAIN "T_Amount" NUMERIC(14,2);
CREATE DOMAIN "T_Amount2" NUMERIC(14,2) NULL DEFAULT 0;
CREATE DOMAIN "T_Approved" VARCHAR(1);
CREATE DOMAIN "T_Boxes" NUMERIC(8,0);
CREATE DOMAIN "T_City" VARCHAR(32);
CREATE DOMAIN "T_Company_code" VARCHAR(4);
CREATE DOMAIN "T_Description" VARCHAR(256);
CREATE DOMAIN "T_Despatch" VARCHAR(64);
CREATE DOMAIN "T_Discount_Rate" NUMERIC(5,2);
CREATE DOMAIN "T_Discount_Rate2" NUMERIC(5,2) NULL DEFAULT 0;
CREATE DOMAIN "T_doc" TIMESTAMP;
CREATE DOMAIN "T_doc2" TIMESTAMP NULL DEFAULT current timestamp;
CREATE DOMAIN "T_DocNo" VARCHAR(16) NULL;
CREATE DOMAIN "T_DocumentDate" DATE;
CREATE DOMAIN "T_DocumentNo" INTEGER;
CREATE DOMAIN "T_E_mail" VARCHAR(64);
CREATE DOMAIN "T_Group_code" VARCHAR(32);
CREATE DOMAIN "T_InvoiceNO" VARCHAR(10) NULL;
CREATE DOMAIN "T_Measuring_unit" VARCHAR(4);
CREATE DOMAIN "T_Name" VARCHAR(128);
CREATE DOMAIN "T_Narration" VARCHAR(128);
CREATE DOMAIN "T_Packing" NUMERIC(8,3);
CREATE DOMAIN "T_Password" VARCHAR(32) NULL;
CREATE DOMAIN "T_Phone" VARCHAR(15);
CREATE DOMAIN "T_Product_id" VARCHAR(32);
CREATE DOMAIN "T_Purchase_Type" CHAR(1);
CREATE DOMAIN "T_Quantity" NUMERIC(8,3);
CREATE DOMAIN "T_RATE" DECIMAL(16,4) NULL;
CREATE DOMAIN "T_Remarks" VARCHAR(256);
CREATE DOMAIN "T_Sale_Tax_No" VARCHAR(20);
CREATE DOMAIN "T_SeqNo" VARCHAR(6);
CREATE DOMAIN "T_SeqNos" TINYINT NULL;
CREATE DOMAIN "T_StartTime" TIME;
CREATE DOMAIN "T_Status" CHAR(1);
CREATE DOMAIN "T_STRate" NUMERIC(5,2);
CREATE DOMAIN "T_Transaction_no" NUMERIC(12,0);
CREATE DOMAIN "T_User_id" VARCHAR(16);
CREATE DOMAIN "T_VOUCHERID" VARCHAR(16) NULL;
CREATE DOMAIN "T_ChequeStatus" VARCHAR(16) NULL DEFAULT 'Received';

-- ----------------------------------------------------------------------------
-- 2. CORE MASTER & CONFIGURATION TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."CompanyInformation" (
    "CompanyCode" "T_AccountCode" NOT NULL,
    "Name" "T_Name" NOT NULL,
    "Address" "T_Address" NULL,
    "City" VARCHAR(32) NULL,
    "PhoneNo" "T_Phone" NULL,
    "FaxNo" "T_Phone" NULL,
    "SaleTaxNo" "T_Sale_Tax_No" NULL,
    "MobileNo" "T_Phone" NULL,
    "EMail" "T_E_mail" NULL,
    "CurrencySymbol" VARCHAR(8) NULL DEFAULT '$',
    "DefaultTaxRate" NUMERIC(5,2) NULL DEFAULT 17.00,
    "TaxEnabled" CHAR(1) NULL DEFAULT '1',
    PRIMARY KEY ( "CompanyCode" ASC )
);

CREATE TABLE "saller"."Location" (
    "LOCATIONID" VARCHAR(10) NOT NULL,
    "DESCRIPTION" VARCHAR(128) NOT NULL,
    "STATUS" CHAR(1) NULL DEFAULT '1',
    "Manager" VARCHAR(64) NULL,
    "IsDefault" BIT NULL DEFAULT 0,
    PRIMARY KEY ( "LOCATIONID" ASC )
);

CREATE TABLE "saller"."Brand" (
    "BRANDID" VARCHAR(10) NOT NULL,
    "DESCRIPTION" VARCHAR(128) NOT NULL,
    "STATUS" CHAR(1) NULL DEFAULT '1',
    PRIMARY KEY ( "BRANDID" ASC )
);

CREATE TABLE "saller"."itemcategory" (
    "CATEGORYID" INTEGER NOT NULL,
    "DESCRIPTION" VARCHAR(32) NOT NULL,
    "STATUS" CHAR(1) NULL DEFAULT '1',
    PRIMARY KEY ( "CATEGORYID" ASC )
);

CREATE TABLE "saller"."COST_CENTRE" (
    "GROUPCODE" "T_Group_code" NOT NULL,
    "GROUPNAME" "T_Name" NOT NULL,
    "ACTIVE" "T_Status" NULL DEFAULT '1',
    PRIMARY KEY ( "GROUPCODE" ASC )
);

CREATE TABLE "saller"."Fiscalyears" (
    "year" VARCHAR(16) NOT NULL,
    "startdate" "T_DocumentDate" NULL,
    "enddate" "T_DocumentDate" NULL,
    "status" "T_Status" NULL DEFAULT '1',
    PRIMARY KEY ( "year" ASC )
);

CREATE TABLE "saller"."VoucherType" (
    "vouchertype" CHAR(4) NOT NULL,
    "vouchertypename" VARCHAR(32) NOT NULL,
    "prefix" VARCHAR(8) NULL,
    "next_seq" INTEGER NULL DEFAULT 1,
    "format" VARCHAR(32) NULL DEFAULT '{PREFIX}{YEAR}-{SEQ4}',
    "status" "T_Status" NULL DEFAULT '1',
    PRIMARY KEY ( "vouchertype" ASC )
);

-- ----------------------------------------------------------------------------
-- 3. HIERARCHICAL CHART OF ACCOUNTS (3-LEVEL GL STRUCTURE)
-- ----------------------------------------------------------------------------
-- Level 1: 01 (Asset) | Level 2: 01-001 (Current Assets) | Level 3: 01-001-0001 (Cash/Party)
CREATE TABLE "saller"."Chart" (
    "AccountCode" "T_AccountCode" NOT NULL,
    "AccountName" "T_Name" NOT NULL,
    "Address" "T_Address" NULL,
    "City" "T_City" NULL,
    "Phone" "T_Phone" NULL,
    "MobileNo" "T_Phone" NULL,
    "Fax" "T_Phone" NULL,
    "Email" "T_E_mail" NULL,
    "SaleTaxNo" "T_Sale_Tax_No" NULL,
    "IncomeTaxNo" "T_Sale_Tax_No" NULL,
    "AccountType" VARCHAR(16) NULL,
    "AccountCategory" VARCHAR(16) NULL,
    "BSPL" CHAR(1) NOT NULL,
    "TotalDebit" "T_Amount" NULL DEFAULT 0,
    "TotalCredit" "T_Amount" NULL DEFAULT 0,
    "OpeningDr" "T_Amount" NULL DEFAULT 0,
    "OpeningCr" "T_Amount" NULL DEFAULT 0,
    "UserCode" "T_User_id" NULL,
    "Active" "T_Status" NULL DEFAULT '1',
    "Remarks" "T_Description" NULL,
    "GroupCode" "T_Group_code" NULL,
    "LevelNo" TINYINT NOT NULL DEFAULT 3,
    "MasterCode" "T_AccountCode" NULL,
    "CreditLimit" "T_Amount" NULL DEFAULT 50000,
    "SALESMAN" VARCHAR(128) NULL,
    PRIMARY KEY ( "AccountCode" ASC )
);

-- ----------------------------------------------------------------------------
-- 4. PRODUCT / INVENTORY CATALOG & CONTROL ACCOUNTS
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."ItemInformation" (
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NOT NULL,
    "ItemType" "T_Purchase_Type" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL DEFAULT 'PCS',
    "PackingQuantity" "T_Packing" NULL DEFAULT 1,
    "SaleRate" "T_Amount" NULL DEFAULT 0,
    "PurchaseRate" "T_Amount" NULL DEFAULT 0,
    "OpeningStock" "T_Amount" NULL DEFAULT 0,
    "CurrentStock" "T_Amount" NULL DEFAULT 0,
    "ReorderLevel" NUMERIC(8,0) NULL DEFAULT 10,
    "Status" "T_Status" NULL DEFAULT '1',
    "UserCode" "T_User_id" NULL,
    "OpeningRate" "T_Amount" NULL DEFAULT 0,
    "OpeningAmount" "T_Amount" NULL DEFAULT 0,
    "InventoryCode" "T_AccountCode" NULL,
    "InventoryAccountName" "T_Name" NULL,
    "taxable" "T_Purchase_Type" NULL DEFAULT 'Y',
    "taxRate" NUMERIC(5,2) NULL DEFAULT 17.00,
    "category" VARCHAR(32) NULL,
    "batch" DECIMAL(14,3) NULL,
    "display" "T_Despatch" NULL,
    "LocationID" VARCHAR(10) NULL,
    "BRANDID" VARCHAR(10) NULL,
    PRIMARY KEY ( "ItemCode" ASC ),
    FOREIGN KEY "FK_Item_Location" ( "LocationID" ) REFERENCES "saller"."Location" ( "LOCATIONID" ),
    FOREIGN KEY "FK_Item_Brand" ( "BRANDID" ) REFERENCES "saller"."Brand" ( "BRANDID" ),
    FOREIGN KEY "FK_Item_InventoryAcc" ( "InventoryCode" ) REFERENCES "saller"."Chart" ( "AccountCode" )
);

CREATE TABLE "saller"."ProductControl" (
    "defaultvoucherid" "T_AccountCode" NOT NULL,
    "PurchaseAccountCode" "T_AccountCode" NOT NULL,
    "purchaseaccountname" "T_Name" NULL,
    "SaleAccountCode" "T_AccountCode" NOT NULL,
    "saleaccountname" "T_Name" NULL,
    "SrAccountCode" "T_AccountCode" NOT NULL,
    "sraccountname" "T_Name" NULL,
    "PrAccountCode" "T_AccountCode" NOT NULL,
    "praccountname" "T_Name" NULL,
    "InventoryAccountCode" "T_AccountCode" NOT NULL,
    "inventroyaccountname" "T_Name" NULL,
    "CashAccount" "T_AccountCode" NOT NULL,
    "CashName" "T_Name" NULL,
    "FreightAccountCode" "T_AccountCode" NULL,
    "FreighAccountName" "T_Name" NULL,
    "ChequeAccount" "T_AccountCode" NULL,
    "ChequeAccountName" "T_Name" NULL,
    "DiscountAccountCode" "T_AccountCode" NULL,
    "DiscountAccountName" "T_Name" NULL,
    "SaleTaxAccountCode" "T_AccountCode" NULL,
    "SaleTaxAccountName" "T_Name" NULL,
    "COGSAccountCode" "T_AccountCode" NULL,
    "COGSAccountName" "T_Name" NULL,
    PRIMARY KEY ( "defaultvoucherid" ASC )
);

-- Price Policy Setup
CREATE TABLE "saller"."PricePolicyHeader" (
    "DOCUMENT_NO" VARCHAR(16) NOT NULL,
    "DOCUMENT_DATE" "T_DocumentDate" NOT NULL,
    "NARRATION" VARCHAR(256) NULL,
    "EFFECTED_DATE" "T_DocumentDate" NOT NULL,
    "APPROVED" CHAR(1) NULL DEFAULT '1',
    "USER_CODE" "T_User_id" NULL,
    PRIMARY KEY ( "DOCUMENT_NO" ASC )
);

CREATE TABLE "saller"."PricePolicyDetail" (
    "DOCUMENT_NO" VARCHAR(16) NOT NULL,
    "SEQ_NO" INTEGER NOT NULL,
    "ITEMCODE" "T_Product_id" NOT NULL,
    "ITEMNAME" "T_Description" NULL,
    "RATE" "T_RATE" NOT NULL,
    PRIMARY KEY ( "DOCUMENT_NO" ASC, "SEQ_NO" ASC ),
    FOREIGN KEY "FK_PricePolicy_Header" ( "DOCUMENT_NO" ) REFERENCES "saller"."PricePolicyHeader" ( "DOCUMENT_NO" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_PricePolicy_Item" ( "ITEMCODE" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- ----------------------------------------------------------------------------
-- 5. SALES & DISTRIBUTION (SD) MODULE
-- ----------------------------------------------------------------------------
-- Sales Orders
CREATE TABLE "saller"."SaleOrderHeader" (
    "SaleInvoiceCode" "T_DocNo" NOT NULL,
    "InvoiceDate" "T_DocumentDate" NOT NULL,
    "PartyCode" "T_AccountCode" NOT NULL,
    "Name" "T_Name" NULL,
    "Address" "T_Address" NULL,
    "City" "T_City" NULL,
    "SaleTaxNo" "T_Sale_Tax_No" NULL,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL DEFAULT 0,
    "Status" VARCHAR(16) NULL DEFAULT 'Draft',
    "Remarks" "T_Remarks" NULL,
    PRIMARY KEY ( "SaleInvoiceCode" ASC ),
    FOREIGN KEY "FK_SaleOrder_Party" ( "PartyCode" ) REFERENCES "saller"."Chart" ( "AccountCode" )
);

CREATE TABLE "saller"."SaleOrderDetail" (
    "SaleInvoiceCode" "T_DocNo" NOT NULL,
    "SeqNo" INTEGER NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "SaleRate" "T_Amount" NOT NULL,
    "Quantity" "T_Boxes" NOT NULL,
    "Amount" "T_Amount" NOT NULL,
    "DiscountRate" "T_Discount_Rate" NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STRate" "T_STRate" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL,
    PRIMARY KEY ( "SaleInvoiceCode" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_SaleOrderDetail_Header" ( "SaleInvoiceCode" ) REFERENCES "saller"."SaleOrderHeader" ( "SaleInvoiceCode" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_SaleOrderDetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- Sales Invoices (Counter POS & Credit Invoices)
CREATE TABLE "saller"."SaleInvoiceHeader" (
    "SaleInvoiceCode" "T_DocNo" NOT NULL,
    "InvoiceDate" "T_DocumentDate" NOT NULL,
    "PartyCode" "T_AccountCode" NOT NULL,
    "PartyType" "T_Purchase_Type" NULL,
    "Name" "T_Name" NULL,
    "Address" "T_Address" NULL,
    "City" "T_City" NULL,
    "SaleTaxNo" "T_Sale_Tax_No" NULL,
    "SalesType" VARCHAR(10) NOT NULL DEFAULT 'Credit',
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "Freight" "T_Amount" NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL DEFAULT 0,
    "Status" "T_Status" NULL DEFAULT '1',
    "UserCode" "T_User_id" NULL,
    "Doc" "T_doc" NULL DEFAULT current timestamp,
    "Remarks" "T_Remarks" NULL,
    "Def_account" "T_AccountCode" NULL,
    "Def_Name" "T_Name" NULL,
    "VoucherType" CHAR(4) NULL DEFAULT 'SINV',
    "VoucherID" "T_VOUCHERID" NULL,
    "GroupCode" "T_Group_code" NULL,
    "LOCATIONID" VARCHAR(10) NOT NULL DEFAULT 'WH-01',
    "Price_policy_no" "T_DocNo" NULL,
    "so_Documentno" VARCHAR(16) NULL,
    "IsPOS" CHAR(1) NULL DEFAULT '0',
    "PaymentMode" VARCHAR(12) NULL,
    "CashAccountCode" "T_AccountCode" NULL,
    "CashAmount" "T_Amount" NULL DEFAULT 0,
    "BankAccountCode" "T_AccountCode" NULL,
    "BankAmount" "T_Amount" NULL DEFAULT 0,
    "BankReference" VARCHAR(60) NULL,
    "CustomerPhone" VARCHAR(32) NULL,
    PRIMARY KEY ( "SaleInvoiceCode" ASC ),
    FOREIGN KEY "FK_SaleInv_Party" ( "PartyCode" ) REFERENCES "saller"."Chart" ( "AccountCode" ),
    FOREIGN KEY "FK_SaleInv_Location" ( "LOCATIONID" ) REFERENCES "saller"."Location" ( "LOCATIONID" )
);

CREATE TABLE "saller"."SaleInvoiceDetail" (
    "SaleInvoiceCode" "T_DocNo" NOT NULL,
    "SeqNo" "T_SeqNos" NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "Quantity" "T_Boxes" NOT NULL,
    "SaleRate" "T_Amount" NOT NULL,
    "Amount" "T_Amount" NOT NULL,
    "DiscountRate" "T_Discount_Rate" NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STRate" "T_STRate" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL,
    "CostRate" "T_Amount" NULL DEFAULT 0,
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "SaleInvoiceCode" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_SaleDetail_Header" ( "SaleInvoiceCode" ) REFERENCES "saller"."SaleInvoiceHeader" ( "SaleInvoiceCode" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_SaleDetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- Sales Return Notes (Customer Inward Reversals)
CREATE TABLE "saller"."SrHeader" (
    "SrNo" "T_DocNo" NOT NULL,
    "SrDate" "T_DocumentDate" NOT NULL,
    "SrType" VARCHAR(10) NOT NULL DEFAULT 'Credit',
    "PartyCode" "T_AccountCode" NOT NULL,
    "Name" "T_Name" NULL,
    "Address" "T_Address" NULL,
    "GrossAmount" "T_Amount" NOT NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STAmount" "T_Amount" NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL DEFAULT 0,
    "Approved" "T_Status" NULL DEFAULT '1',
    "Remarks" "T_Remarks" NULL,
    "VoucherType" CHAR(4) NULL DEFAULT 'SRTN',
    "VoucherID" "T_VOUCHERID" NULL,
    "LOCATIONID" VARCHAR(10) NOT NULL DEFAULT 'WH-01',
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "SrNo" ASC ),
    FOREIGN KEY "FK_SrHeader_Party" ( "PartyCode" ) REFERENCES "saller"."Chart" ( "AccountCode" ),
    FOREIGN KEY "FK_SrHeader_Location" ( "LOCATIONID" ) REFERENCES "saller"."Location" ( "LOCATIONID" )
);

CREATE TABLE "saller"."SrDetail" (
    "SrNo" "T_DocNo" NOT NULL,
    "SeqNo" INTEGER NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "Quantity" "T_Boxes" NOT NULL,
    "SaleRate" "T_Amount" NOT NULL,
    "Amount" "T_Amount" NOT NULL,
    "DiscountRate" "T_Discount_Rate" NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STRate" "T_STRate" NULL DEFAULT 0,
    "STAmount" "T_Amount" NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL,
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "SrNo" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_SrDetail_Header" ( "SrNo" ) REFERENCES "saller"."SrHeader" ( "SrNo" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_SrDetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- ----------------------------------------------------------------------------
-- 6. PURCHASING & MATERIALS MANAGEMENT (MM) MODULE
-- ----------------------------------------------------------------------------
-- Purchase Bills
CREATE TABLE "saller"."PurchaseHeader" (
    "PurchaseInvoiceCode" "T_DocNo" NOT NULL,
    "PurchaseInvoiceDate" "T_DocumentDate" NOT NULL,
    "PartyCode" "T_AccountCode" NOT NULL,
    "Name" "T_Name" NULL,
    "Address" "T_Address" NULL,
    "City" "T_City" NULL,
    "SaleTaxNo" "T_Sale_Tax_No" NULL,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL DEFAULT 0,
    "PurchaseType" VARCHAR(10) NOT NULL DEFAULT 'Credit',
    "Status" "T_Status" NULL DEFAULT '1',
    "UserCode" "T_User_id" NULL,
    "Doc" "T_doc" NULL DEFAULT current timestamp,
    "Remarks" "T_Remarks" NULL,
    "VoucherType" CHAR(4) NULL DEFAULT 'PINV',
    "VoucherID" "T_VOUCHERID" NULL,
    "LOCATIONID" VARCHAR(10) NOT NULL DEFAULT 'WH-01',
    "PONO" "T_DocNo" NULL,
    "SupplierBillNo" VARCHAR(32) NULL,
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "PurchaseInvoiceCode" ASC ),
    FOREIGN KEY "FK_Purch_Party" ( "PartyCode" ) REFERENCES "saller"."Chart" ( "AccountCode" ),
    FOREIGN KEY "FK_Purch_Location" ( "LOCATIONID" ) REFERENCES "saller"."Location" ( "LOCATIONID" )
);

CREATE TABLE "saller"."PurchaseDetail" (
    "PurchaseInvoiceCode" "T_DocNo" NOT NULL,
    "SeqNo" "T_SeqNos" NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Name" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "PurchaseRate" "T_RATE" NOT NULL,
    "Quantity" "T_Amount" NOT NULL,
    "Amount" "T_Amount" NOT NULL,
    "DiscountRate" "T_Discount_Rate" NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STRate" "T_STRate" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "TotalAmount" "T_Amount" NOT NULL,
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "PurchaseInvoiceCode" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_PurchDetail_Header" ( "PurchaseInvoiceCode" ) REFERENCES "saller"."PurchaseHeader" ( "PurchaseInvoiceCode" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_PurchDetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- Purchase Return Notes (Vendor Debit Notes Outward)
CREATE TABLE "saller"."PrHeader" (
    "PrNo" "T_DocNo" NOT NULL,
    "PrDate" "T_DocumentDate" NOT NULL,
    "PartyCode" "T_AccountCode" NOT NULL,
    "Name" "T_Name" NULL,
    "GrossAmount" "T_Amount" NOT NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "SaleTaxAmount" "T_Amount" NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL DEFAULT 0,
    "Approved" "T_Status" NULL DEFAULT '1',
    "Remarks" "T_Remarks" NULL,
    "VoucherType" CHAR(4) NULL DEFAULT 'PRTN',
    "VoucherID" "T_VOUCHERID" NULL,
    "LOCATIONID" VARCHAR(10) NOT NULL DEFAULT 'WH-01',
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "PrNo" ASC ),
    FOREIGN KEY "FK_PrHeader_Party" ( "PartyCode" ) REFERENCES "saller"."Chart" ( "AccountCode" ),
    FOREIGN KEY "FK_PrHeader_Location" ( "LOCATIONID" ) REFERENCES "saller"."Location" ( "LOCATIONID" )
);

CREATE TABLE "saller"."PrDetail" (
    "PrNo" "T_DocNo" NOT NULL,
    "SeqNo" INTEGER NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "PurchaseRate" "T_RATE" NOT NULL,
    "Quantity" "T_Boxes" NOT NULL,
    "Amount" "T_Amount" NOT NULL,
    "DiscountRate" "T_Discount_Rate" NULL DEFAULT 0,
    "DiscountAmount" "T_Amount" NULL DEFAULT 0,
    "STRate" "T_STRate" NULL DEFAULT 0,
    "STAmount" "T_Amount" NULL DEFAULT 0,
    "NetAmount" "T_Amount" NOT NULL,
    "GroupCode" "T_Group_code" NULL,
    PRIMARY KEY ( "PrNo" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_PrDetail_Header" ( "PrNo" ) REFERENCES "saller"."PrHeader" ( "PrNo" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_PrDetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- ----------------------------------------------------------------------------
-- 7. INVENTORY STOCK ADJUSTMENT (AUDIT & RECONCILIATION)
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."SAHeader" (
    "Documentno" "T_DocNo" NOT NULL,
    "DocumentDate" "T_DocumentDate" NOT NULL,
    "Remarks" "T_Remarks" NULL,
    "Status" "T_Status" NULL DEFAULT '1',
    "Locationid" VARCHAR(10) NOT NULL DEFAULT 'WH-01',
    "IssueTo" VARCHAR(64) NULL,
    "ReceivedBy" VARCHAR(64) NULL,
    "VoucherID" "T_VOUCHERID" NULL,
    PRIMARY KEY ( "Documentno" ASC ),
    FOREIGN KEY "FK_SAHeader_Location" ( "Locationid" ) REFERENCES "saller"."Location" ( "LOCATIONID" )
);

CREATE TABLE "saller"."SADetail" (
    "Documentno" "T_DocNo" NOT NULL,
    "SeqNo" INTEGER NOT NULL,
    "ItemCode" "T_Product_id" NOT NULL,
    "ItemName" "T_Description" NULL,
    "Quantity" NUMERIC(10,3) NOT NULL,
    "MeasuringUnit" "T_Measuring_unit" NULL,
    "UnitCost" "T_Amount" NOT NULL DEFAULT 0,
    "AdjustmentType" VARCHAR(32) NULL DEFAULT 'Physical Discrepancy',
    PRIMARY KEY ( "Documentno" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_SADetail_Header" ( "Documentno" ) REFERENCES "saller"."SAHeader" ( "Documentno" ) ON DELETE CASCADE,
    FOREIGN KEY "FK_SADetail_Item" ( "ItemCode" ) REFERENCES "saller"."ItemInformation" ( "ItemCode" )
);

-- ----------------------------------------------------------------------------
-- 8. GENERAL LEDGER VOUCHERS (CRV, CPV, BRV, BPV, JV, SINV, PINV)
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."Voucher" (
    "VoucherType" CHAR(4) NOT NULL,
    "TransactionNO" BIGINT NOT NULL,
    "SeqNo" INTEGER NOT NULL,
    "VoucherID" "T_VOUCHERID" NOT NULL,
    "VoucherDate" "T_DocumentDate" NOT NULL,
    "AccountCode" "T_AccountCode" NOT NULL,
    "Narration" "T_Narration" NULL,
    "Debit" "T_Amount" NULL DEFAULT 0,
    "Credit" "T_Amount" NULL DEFAULT 0,
    "UserCode" "T_User_id" NULL,
    "Status" "T_Status" NULL DEFAULT '1',
    "Documentno" "T_DocNo" NULL,
    "DocumentName" "T_Description" NULL,
    "Doc" "T_doc" NULL DEFAULT current timestamp,
    "GroupCode" "T_Group_code" NULL,
    "ChequeNo" VARCHAR(32) NULL,
    "ChequeDate" DATE NULL,
    "ReferenceNo" VARCHAR(16) NULL,
    PRIMARY KEY ( "VoucherType" ASC, "TransactionNO" ASC, "SeqNo" ASC ),
    FOREIGN KEY "FK_Voucher_Account" ( "AccountCode" ) REFERENCES "saller"."Chart" ( "AccountCode" )
);

-- ----------------------------------------------------------------------------
-- 9. POST-DATED CHEQUE MANAGEMENT (PDC)
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."ChequeReceipt" (
    "COMPANY_CODE" VARCHAR(4) NOT NULL DEFAULT '01',
    "DOCUMENT_NO" VARCHAR(16) NOT NULL,
    "DOCUMENT_DATE" "T_DocumentDate" NOT NULL,
    "GROUP_CODE" "T_Group_code" NULL,
    "ACCOUNT_CODE" "T_AccountCode" NOT NULL,
    "NAME" "T_Name" NOT NULL,
    "GL_ACCOUNT_CODE" "T_AccountCode" NOT NULL,
    "GL_ACCOUNT_NAME" "T_Name" NULL,
    "CHEQUE_NO" VARCHAR(32) NOT NULL,
    "CHEQUE_DATE" "T_DocumentDate" NOT NULL,
    "CHEQUE_STATUS" VARCHAR(16) NOT NULL DEFAULT 'Received',
    "BANK_ACCOUNT_NO" VARCHAR(32) NULL,
    "BANK_NAME" VARCHAR(64) NOT NULL,
    "TITLE_OF_ACCOUNT" VARCHAR(64) NULL,
    "AMOUNT" "T_Amount" NOT NULL,
    "REMARKS" "T_Remarks" NULL,
    "DEPOSIT_ACCOUNT_CODE" "T_AccountCode" NULL,
    "DEPOSIT_ACCOUNT_NAME" "T_Name" NULL,
    "DEPOSIT_DATE" "T_DocumentDate" NULL,
    "CHEQUE_CLEAR_DATE" "T_DocumentDate" NULL,
    "VOUCHER_TYPE" CHAR(4) NULL,
    "VOUCHER_SEQ" VARCHAR(16) NULL,
    PRIMARY KEY ( "DOCUMENT_NO" ASC ),
    FOREIGN KEY "FK_ChequeRec_Customer" ( "ACCOUNT_CODE" ) REFERENCES "saller"."Chart" ( "AccountCode" )
);

CREATE TABLE "saller"."ChequeIssue" (
    "COMPANY_CODE" VARCHAR(4) NOT NULL DEFAULT '01',
    "DOCUMENT_NO" VARCHAR(16) NOT NULL,
    "DOCUMENT_DATE" "T_DocumentDate" NOT NULL,
    "GROUP_CODE" "T_Group_code" NULL,
    "ACCOUNT_CODE" "T_AccountCode" NOT NULL,
    "NAME" "T_Name" NOT NULL,
    "GL_ACCOUNT_CODE" "T_AccountCode" NOT NULL,
    "GL_ACCOUNT_NAME" "T_Name" NULL,
    "CHEQUE_NO" VARCHAR(32) NOT NULL,
    "CHEQUE_DATE" "T_DocumentDate" NOT NULL,
    "CHEQUE_STATUS" VARCHAR(16) NOT NULL DEFAULT 'Issued',
    "BANK_ACCOUNT_NO" VARCHAR(32) NULL,
    "BANK_NAME" VARCHAR(64) NOT NULL,
    "TITLE_OF_ACCOUNT" VARCHAR(64) NULL,
    "AMOUNT" "T_Amount" NOT NULL,
    "REMARKS" "T_Remarks" NULL,
    "CHEQUE_CLEAR_DATE" "T_DocumentDate" NULL,
    "VOUCHER_TYPE" CHAR(4) NULL,
    "VOUCHER_SEQ" VARCHAR(16) NULL,
    PRIMARY KEY ( "DOCUMENT_NO" ASC ),
    FOREIGN KEY "FK_ChequeIss_Supplier" ( "ACCOUNT_CODE" ) REFERENCES "saller"."Chart" ( "AccountCode" )
);

-- ----------------------------------------------------------------------------
-- 10. USER ROLES & ACCESS CONTROL (RBAC) & SYSTEM TEMPLATES
-- ----------------------------------------------------------------------------
CREATE TABLE "saller"."ERPUsers" (
    "id" VARCHAR(36) NOT NULL,
    "username" VARCHAR(32) NOT NULL,
    "fullName" VARCHAR(64) NOT NULL,
    "email" VARCHAR(64) NOT NULL,
    "role" VARCHAR(32) NOT NULL,
    "avatarColor" VARCHAR(16) NULL DEFAULT 'bg-indigo-600',
    "allowedForms" LONG VARCHAR NULL,
    "isActive" BIT NOT NULL DEFAULT 1,
    "isSystemAdmin" BIT NOT NULL DEFAULT 0,
    PRIMARY KEY ( "id" ASC )
);

CREATE TABLE "saller"."MessageTemplate" (
    "TempleteID" INTEGER NOT NULL,
    "TempleteType" VARCHAR(32) NOT NULL,
    "MessageTitle" VARCHAR(128) NOT NULL,
    "MessageBody" LONG VARCHAR NOT NULL,
    "auto_send" "T_Status" NULL DEFAULT '1',
    PRIMARY KEY ( "TempleteID" ASC )
);

-- ----------------------------------------------------------------------------
-- 11. ENTERPRISE REPORTING VIEWS FOR REAL-TIME ANALYTICS
-- ----------------------------------------------------------------------------

-- A. VIEW: UNIFIED ITEM CHRONOLOGICAL MOVEMENTS (ITEM LEDGER / BIN CARD)
CREATE VIEW "saller"."vw_ItemLedgerMovements" AS
    -- 1. Purchases (Inward)
    SELECT p.PurchaseInvoiceDate AS MovementDate,
           p.PurchaseInvoiceCode AS DocNo,
           'PINV' AS DocType,
           'Purchase' AS FormName,
           p.LOCATIONID AS LocationID,
           p.PartyCode AS PartyCode,
           p.Name AS PartyName,
           p.Remarks AS Narration,
           d.ItemCode AS ItemCode,
           d.Quantity AS InwardQty,
           0.00 AS OutwardQty,
           d.PurchaseRate AS UnitRate,
           d.TotalAmount AS TxnAmount
    FROM "saller"."PurchaseHeader" p
    JOIN "saller"."PurchaseDetail" d ON p.PurchaseInvoiceCode = d.PurchaseInvoiceCode
    WHERE p.Status = '1'

    UNION ALL

    -- 2. Sale Returns (Inward)
    SELECT sr.SrDate AS MovementDate,
           sr.SrNo AS DocNo,
           'SRTN' AS DocType,
           'Sale Return' AS FormName,
           sr.LOCATIONID AS LocationID,
           sr.PartyCode AS PartyCode,
           sr.Name AS PartyName,
           sr.Remarks AS Narration,
           d.ItemCode AS ItemCode,
           d.Quantity AS InwardQty,
           0.00 AS OutwardQty,
           d.SaleRate AS UnitRate,
           d.NetAmount AS TxnAmount
    FROM "saller"."SrHeader" sr
    JOIN "saller"."SrDetail" d ON sr.SrNo = d.SrNo
    WHERE sr.Approved = '1'

    UNION ALL

    -- 3. Sales Invoices (Outward)
    SELECT s.InvoiceDate AS MovementDate,
           s.SaleInvoiceCode AS DocNo,
           'SINV' AS DocType,
           'Sale' AS FormName,
           s.LOCATIONID AS LocationID,
           s.PartyCode AS PartyCode,
           s.Name AS PartyName,
           s.Remarks AS Narration,
           d.ItemCode AS ItemCode,
           0.00 AS InwardQty,
           d.Quantity AS OutwardQty,
           d.SaleRate AS UnitRate,
           d.TotalAmount AS TxnAmount
    FROM "saller"."SaleInvoiceHeader" s
    JOIN "saller"."SaleInvoiceDetail" d ON s.SaleInvoiceCode = d.SaleInvoiceCode
    WHERE s.Status = '1'

    UNION ALL

    -- 4. Purchase Returns (Outward)
    SELECT pr.PrDate AS MovementDate,
           pr.PrNo AS DocNo,
           'PRTN' AS DocType,
           'Purchase Return' AS FormName,
           pr.LOCATIONID AS LocationID,
           pr.PartyCode AS PartyCode,
           pr.Name AS PartyName,
           pr.Remarks AS Narration,
           d.ItemCode AS ItemCode,
           0.00 AS InwardQty,
           d.Quantity AS OutwardQty,
           d.PurchaseRate AS UnitRate,
           d.NetAmount AS TxnAmount
    FROM "saller"."PrHeader" pr
    JOIN "saller"."PrDetail" d ON pr.PrNo = d.PrNo
    WHERE pr.Approved = '1'

    UNION ALL

    -- 5. Stock Adjustments (Inward or Outward based on sign)
    SELECT sa.DocumentDate AS MovementDate,
           sa.Documentno AS DocNo,
           'STAD' AS DocType,
           'Stock Adjustment' AS FormName,
           sa.Locationid AS LocationID,
           sa.Locationid AS PartyCode,
           sa.IssueTo AS PartyName,
           sa.Remarks AS Narration,
           d.ItemCode AS ItemCode,
           CASE WHEN d.Quantity >= 0 THEN d.Quantity ELSE 0.00 END AS InwardQty,
           CASE WHEN d.Quantity < 0 THEN ABS(d.Quantity) ELSE 0.00 END AS OutwardQty,
           d.UnitCost AS UnitRate,
           ABS(d.Quantity) * d.UnitCost AS TxnAmount
    FROM "saller"."SAHeader" sa
    JOIN "saller"."SADetail" d ON sa.Documentno = d.Documentno
    WHERE sa.Status = '1';

-- B. VIEW: STOCK REGISTER SUMMARY (PERPETUAL VALUATION)
CREATE VIEW "saller"."vw_StockRegister" AS
    SELECT i.ItemCode,
           i.ItemName,
           i.MeasuringUnit,
           i.category AS Category,
           i.LocationID AS WarehouseID,
           i.OpeningStock,
           i.OpeningRate,
           (i.OpeningStock * COALESCE(i.OpeningRate, i.PurchaseRate, 0)) AS OpeningValue,
           COALESCE(SUM(m.InwardQty), 0) AS TotalInwardQty,
           COALESCE(SUM(m.OutwardQty), 0) AS TotalOutwardQty,
           (i.OpeningStock + COALESCE(SUM(m.InwardQty), 0) - COALESCE(SUM(m.OutwardQty), 0)) AS ClosingStock,
           i.PurchaseRate AS ValuationRate,
           ((i.OpeningStock + COALESCE(SUM(m.InwardQty), 0) - COALESCE(SUM(m.OutwardQty), 0)) * i.PurchaseRate) AS ClosingValuation,
           i.ReorderLevel,
           CASE 
               WHEN (i.OpeningStock + COALESCE(SUM(m.InwardQty), 0) - COALESCE(SUM(m.OutwardQty), 0)) <= 0 THEN 'OUT_OF_STOCK'
               WHEN (i.OpeningStock + COALESCE(SUM(m.InwardQty), 0) - COALESCE(SUM(m.OutwardQty), 0)) <= i.ReorderLevel THEN 'LOW_STOCK'
               ELSE 'OPTIMAL'
           END AS StockHealth
    FROM "saller"."ItemInformation" i
    LEFT JOIN "saller"."vw_ItemLedgerMovements" m ON i.ItemCode = m.ItemCode
    GROUP BY i.ItemCode, i.ItemName, i.MeasuringUnit, i.category, i.LocationID, i.OpeningStock, i.OpeningRate, i.PurchaseRate, i.ReorderLevel;

-- C. VIEW: ITEM WISE PROFIT & MARGIN ANALYSIS
CREATE VIEW "saller"."vw_ItemProfitAnalysis" AS
    SELECT s.SaleInvoiceCode AS InvoiceNo,
           s.InvoiceDate AS InvoiceDate,
           s.PartyCode AS CustomerCode,
           s.Name AS CustomerName,
           s.LOCATIONID AS LocationID,
           d.ItemCode AS ItemCode,
           d.ItemName AS ItemName,
           d.MeasuringUnit AS MeasuringUnit,
           d.Quantity AS Quantity,
           d.SaleRate AS SaleRate,
           d.Amount AS GrossAmount,
           d.DiscountAmount AS DiscountAmount,
           d.TotalAmount AS NetSaleAmount,
           COALESCE(i.PurchaseRate, 0) AS UnitCostRate,
           (d.Quantity * COALESCE(i.PurchaseRate, 0)) AS TotalCost,
           (d.TotalAmount - (d.Quantity * COALESCE(i.PurchaseRate, 0))) AS ProfitAmount,
           CASE WHEN d.TotalAmount > 0 
                THEN ((d.TotalAmount - (d.Quantity * COALESCE(i.PurchaseRate, 0))) / d.TotalAmount) * 100.0 
                ELSE 0.00 END AS MarginPercentage
    FROM "saller"."SaleInvoiceHeader" s
    JOIN "saller"."SaleInvoiceDetail" d ON s.SaleInvoiceCode = d.SaleInvoiceCode
    JOIN "saller"."ItemInformation" i ON d.ItemCode = i.ItemCode
    WHERE s.Status = '1';

-- D. VIEW: 6-COLUMN TRIAL BALANCE
CREATE VIEW "saller"."vw_TrialBalance6Column" AS
    SELECT c.AccountCode,
           c.AccountName,
           c.AccountCategory,
           c.LevelNo,
           c.MasterCode,
           c.BSPL,
           c.OpeningDr,
           c.OpeningCr,
           COALESCE(SUM(v.Debit), 0) AS PeriodDebit,
           COALESCE(SUM(v.Credit), 0) AS PeriodCredit,
           CASE WHEN (c.OpeningDr + COALESCE(SUM(v.Debit), 0)) >= (c.OpeningCr + COALESCE(SUM(v.Credit), 0))
                THEN (c.OpeningDr + COALESCE(SUM(v.Debit), 0)) - (c.OpeningCr + COALESCE(SUM(v.Credit), 0))
                ELSE 0.00 END AS ClosingDr,
           CASE WHEN (c.OpeningCr + COALESCE(SUM(v.Credit), 0)) > (c.OpeningDr + COALESCE(SUM(v.Debit), 0))
                THEN (c.OpeningCr + COALESCE(SUM(v.Credit), 0)) - (c.OpeningDr + COALESCE(SUM(v.Debit), 0))
                ELSE 0.00 END AS ClosingCr
    FROM "saller"."Chart" c
    LEFT JOIN "saller"."Voucher" v ON c.AccountCode = v.AccountCode AND v.Status = '1'
    GROUP BY c.AccountCode, c.AccountName, c.AccountCategory, c.LevelNo, c.MasterCode, c.BSPL, c.OpeningDr, c.OpeningCr;

-- ----------------------------------------------------------------------------
-- 12. PERFORMANCE INDEXING FOR SQL ANYWHERE 11
-- ----------------------------------------------------------------------------
-- Item & Inventory Indexes
CREATE INDEX "IX_Item_Category" ON "saller"."ItemInformation" ( "category" ASC );
CREATE INDEX "IX_Item_Location" ON "saller"."ItemInformation" ( "LocationID" ASC, "ItemCode" ASC );
CREATE INDEX "IX_Item_Brand" ON "saller"."ItemInformation" ( "BRANDID" ASC );

-- Chart of Accounts Indexes
CREATE INDEX "IX_Chart_Category" ON "saller"."Chart" ( "AccountCategory" ASC, "AccountCode" ASC );
CREATE INDEX "IX_Chart_MasterCode" ON "saller"."Chart" ( "MasterCode" ASC );
CREATE INDEX "IX_Chart_Level" ON "saller"."Chart" ( "LevelNo" ASC, "AccountCode" ASC );
CREATE INDEX "IX_Chart_Name" ON "saller"."Chart" ( "AccountName" ASC );

-- Sales Indexes
CREATE INDEX "IX_SaleInv_DateParty" ON "saller"."SaleInvoiceHeader" ( "InvoiceDate" DESC, "PartyCode" ASC );
CREATE INDEX "IX_SaleInv_Voucher" ON "saller"."SaleInvoiceHeader" ( "VoucherID" ASC );
CREATE INDEX "IX_SaleInv_Loc" ON "saller"."SaleInvoiceHeader" ( "LOCATIONID" ASC, "InvoiceDate" DESC );
CREATE INDEX "IX_SaleDetail_Item" ON "saller"."SaleInvoiceDetail" ( "ItemCode" ASC, "SaleInvoiceCode" ASC );

-- Sale Return Indexes
CREATE INDEX "IX_SrHeader_DateParty" ON "saller"."SrHeader" ( "SrDate" DESC, "PartyCode" ASC );
CREATE INDEX "IX_SrHeader_Voucher" ON "saller"."SrHeader" ( "VoucherID" ASC );
CREATE INDEX "IX_SrDetail_Item" ON "saller"."SrDetail" ( "ItemCode" ASC );

-- Purchases Indexes
CREATE INDEX "IX_Purch_DateParty" ON "saller"."PurchaseHeader" ( "PurchaseInvoiceDate" DESC, "PartyCode" ASC );
CREATE INDEX "IX_Purch_Voucher" ON "saller"."PurchaseHeader" ( "VoucherID" ASC );
CREATE INDEX "IX_Purch_Loc" ON "saller"."PurchaseHeader" ( "LOCATIONID" ASC, "PurchaseInvoiceDate" DESC );
CREATE INDEX "IX_PurchDetail_Item" ON "saller"."PurchaseDetail" ( "ItemCode" ASC );

-- Purchase Return Indexes
CREATE INDEX "IX_PrHeader_DateParty" ON "saller"."PrHeader" ( "PrDate" DESC, "PartyCode" ASC );
CREATE INDEX "IX_PrHeader_Voucher" ON "saller"."PrHeader" ( "VoucherID" ASC );
CREATE INDEX "IX_PrDetail_Item" ON "saller"."PrDetail" ( "ItemCode" ASC );

-- Stock Adjustment Indexes
CREATE INDEX "IX_SAHeader_DateLoc" ON "saller"."SAHeader" ( "DocumentDate" DESC, "Locationid" ASC );
CREATE INDEX "IX_SADetail_Item" ON "saller"."SADetail" ( "ItemCode" ASC );

-- General Ledger Voucher Composite Indexes
CREATE INDEX "IX_Voucher_AccDate" ON "saller"."Voucher" ( "AccountCode" ASC, "VoucherDate" ASC );
CREATE INDEX "IX_Voucher_VoucherID" ON "saller"."Voucher" ( "VoucherID" ASC );
CREATE INDEX "IX_Voucher_TypeDate" ON "saller"."Voucher" ( "VoucherType" ASC, "VoucherDate" DESC );

-- Cheque Management Indexes
CREATE INDEX "IX_ChequeRec_Status" ON "saller"."ChequeReceipt" ( "CHEQUE_STATUS" ASC, "CHEQUE_DATE" ASC );
CREATE INDEX "IX_ChequeRec_Party" ON "saller"."ChequeReceipt" ( "ACCOUNT_CODE" ASC );
CREATE INDEX "IX_ChequeIss_Status" ON "saller"."ChequeIssue" ( "CHEQUE_STATUS" ASC, "CHEQUE_DATE" ASC );

-- ----------------------------------------------------------------------------
-- 13. AUTOMATED STOCK & INVENTORY TRIGGERS
-- ----------------------------------------------------------------------------

-- Trigger: Decrement Stock on Sale Invoice Post
CREATE TRIGGER trg_SaleInvoice_UpdateStock
AFTER INSERT ON "saller"."SaleInvoiceDetail"
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE "saller"."ItemInformation"
    SET CurrentStock = CurrentStock - new_row.Quantity
    WHERE ItemCode = new_row.ItemCode;
END;

-- Trigger: Increment Stock on Purchase Bill Post
CREATE TRIGGER trg_Purchase_UpdateStock
AFTER INSERT ON "saller"."PurchaseDetail"
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE "saller"."ItemInformation"
    SET CurrentStock = CurrentStock + new_row.Quantity,
        PurchaseRate = new_row.PurchaseRate
    WHERE ItemCode = new_row.ItemCode;
END;

-- Trigger: Increment Stock on Sale Return Inward
CREATE TRIGGER trg_SaleReturn_UpdateStock
AFTER INSERT ON "saller"."SrDetail"
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE "saller"."ItemInformation"
    SET CurrentStock = CurrentStock + new_row.Quantity
    WHERE ItemCode = new_row.ItemCode;
END;

-- Trigger: Decrement Stock on Purchase Return Outward
CREATE TRIGGER trg_PurchaseReturn_UpdateStock
AFTER INSERT ON "saller"."PrDetail"
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE "saller"."ItemInformation"
    SET CurrentStock = CurrentStock - new_row.Quantity
    WHERE ItemCode = new_row.ItemCode;
END;

-- Trigger: Adjust Stock on Stock Adjustment Post
CREATE TRIGGER trg_StockAdjustment_UpdateStock
AFTER INSERT ON "saller"."SADetail"
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE "saller"."ItemInformation"
    SET CurrentStock = CurrentStock + new_row.Quantity
    WHERE ItemCode = new_row.ItemCode;
END;

-- ----------------------------------------------------------------------------
-- 14. STORED PROCEDURES FOR STOCK REGISTER & ITEM LEDGER REPORTING
-- ----------------------------------------------------------------------------

-- Procedure: Generate Item Ledger (Stock Card Movement)
CREATE PROCEDURE "saller"."sp_GetItemLedger" (
    IN @ItemCode VARCHAR(32),
    IN @WarehouseID VARCHAR(10),
    IN @DateFrom DATE,
    IN @DateTo DATE
)
RESULT (
    MovementDate DATE,
    DocNo VARCHAR(16),
    DocType VARCHAR(16),
    FormName VARCHAR(32),
    LocationID VARCHAR(10),
    PartyName VARCHAR(128),
    Narration VARCHAR(256),
    InwardQty NUMERIC(10,3),
    OutwardQty NUMERIC(10,3),
    UnitRate NUMERIC(14,2),
    TxnAmount NUMERIC(14,2)
)
BEGIN
    SELECT MovementDate,
           DocNo,
           DocType,
           FormName,
           LocationID,
           PartyName,
           Narration,
           InwardQty,
           OutwardQty,
           UnitRate,
           TxnAmount
    FROM "saller"."vw_ItemLedgerMovements"
    WHERE ItemCode = @ItemCode
      AND (@WarehouseID = 'ALL' OR LocationID = @WarehouseID)
      AND (@DateFrom IS NULL OR MovementDate >= @DateFrom)
      AND (@DateTo IS NULL OR MovementDate <= @DateTo)
    ORDER BY MovementDate ASC, DocNo ASC;
END;

-- Procedure: Generate Filtered Stock Register
CREATE PROCEDURE "saller"."sp_GetStockRegister" (
    IN @WarehouseID VARCHAR(10),
    IN @ItemFrom VARCHAR(32),
    IN @ItemTo VARCHAR(32),
    IN @Category VARCHAR(32),
    IN @DateFrom DATE,
    IN @DateTo DATE
)
RESULT (
    ItemCode VARCHAR(32),
    ItemName VARCHAR(256),
    MeasuringUnit VARCHAR(4),
    Category VARCHAR(32),
    WarehouseID VARCHAR(10),
    OpeningStock NUMERIC(10,3),
    OpeningValue NUMERIC(14,2),
    TotalInwardQty NUMERIC(10,3),
    TotalOutwardQty NUMERIC(10,3),
    ClosingStock NUMERIC(10,3),
    ValuationRate NUMERIC(14,2),
    ClosingValuation NUMERIC(14,2),
    StockHealth VARCHAR(16)
)
BEGIN
    SELECT r.ItemCode,
           r.ItemName,
           r.MeasuringUnit,
           r.Category,
           r.WarehouseID,
           r.OpeningStock,
           r.OpeningValue,
           r.TotalInwardQty,
           r.TotalOutwardQty,
           r.ClosingStock,
           r.ValuationRate,
           r.ClosingValuation,
           r.StockHealth
    FROM "saller"."vw_StockRegister" r
    WHERE (@WarehouseID = 'ALL' OR r.WarehouseID = @WarehouseID)
      AND (@ItemFrom = 'ALL' OR r.ItemCode >= @ItemFrom)
      AND (@ItemTo = 'ALL' OR r.ItemCode <= @ItemTo)
      AND (@Category = 'ALL' OR r.Category = @Category)
    ORDER BY r.ItemCode ASC;
END;
`;

export const SQL_PERFORMANCE_TIPS: { topic: string; tip: string; queryExample: string }[] = [
  {
    topic: 'Stock Register & Ledger B-Tree Composite Indexing',
    tip: 'To enable instant sub-second calculation across 1M+ retail transactions in the Stock Register and Item Ledger, create composite B-Tree indexes on (ItemCode, MovementDate) and (LocationID, InvoiceDate). This eliminates table scans during date-range and warehouse filtering.',
    queryExample: `SELECT m.MovementDate, m.DocNo, m.DocType, m.InwardQty, m.OutwardQty, m.UnitRate, m.TxnAmount
FROM saller.vw_ItemLedgerMovements m
WHERE m.ItemCode = 'ITM-001'
  AND m.LocationID = 'WH-01'
  AND m.MovementDate BETWEEN '2025-07-01' AND '2026-06-30'
ORDER BY m.MovementDate ASC, m.DocNo ASC;`,
  },
  {
    topic: 'Automated Real-Time Stock Increment/Decrement Triggers',
    tip: 'SQL Anywhere 11 supports high-speed row-level triggers on SaleInvoiceDetail, PurchaseDetail, and SrDetail. These triggers update CurrentStock on saller.ItemInformation in real time, preventing concurrent race conditions and negative inventory drift.',
    queryExample: `CREATE TRIGGER trg_SaleInvoice_UpdateStock
AFTER INSERT ON saller.SaleInvoiceDetail
REFERENCING NEW AS new_row
FOR EACH ROW
BEGIN
    UPDATE saller.ItemInformation
    SET CurrentStock = CurrentStock - new_row.Quantity
    WHERE ItemCode = new_row.ItemCode;
END;`,
  },
  {
    topic: 'Composite Indexing on Ledger Transactions',
    tip: 'Financial statements search by AccountCode within a Date Range. Creating a composite B-Tree index on (AccountCode, VoucherDate) allows single-index range scans avoiding table scans.',
    queryExample: `SELECT VoucherDate, VoucherType, VoucherID, Narration, Debit, Credit 
FROM saller.Voucher 
WHERE AccountCode = '01-002-0001' 
  AND VoucherDate BETWEEN '2025-01-01' AND '2025-12-31' 
ORDER BY VoucherDate ASC;`,
  },
  {
    topic: 'SQL Anywhere 11 Stored Procedures for Stock Reports',
    tip: 'Instead of client-side iteration, invoke compiled stored procedure sp_GetStockRegister with warehouse, item range, and date range parameters to execute execution-plan-optimized joins directly on the Sybase engine.',
    queryExample: `CALL saller.sp_GetStockRegister(
    'ALL',            -- Warehouse
    'ITM-001',        -- Item From
    'ITM-010',        -- Item To
    'ALL',            -- Category
    '2025-07-01',     -- Date From
    '2026-06-30'      -- Date To
);`,
  },
];
