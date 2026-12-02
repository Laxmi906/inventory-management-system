
const { parse } = require("csv-parse/sync");
const { z } = require("zod");
const inventoryToolsService = require("./inventory-tools.service");

const REQUIRED_CSV_HEADERS = [
    "sku",
    "name",
    "unitOfMeasure",
    "reorderLevel",
    "categoryName",
];

const itemRowSchema = z.object({
    sku: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(255),
    description: z.string().optional().default(""),
    unitOfMeasure: z.string().trim().min(1).max(50),
    reorderLevel: z.string()
        .trim()
        .regex(/^\d+(\.\d{1,3})?$/)
        .refine((value) => Number.isFinite(Number(value))),
    categoryName: z.string().trim().min(1).max(100),
});

const bulkReceiptRowSchema = z.object({
    itemId: z.coerce.number().int().positive(),
    locationId: z.coerce.number().int().positive(),
    quantity: z.union([z.string(), z.number()])
        .transform((value) => String(value).trim())
        .refine(
            (value) =>
                /^\d+(\.\d{1,3})?$/.test(value) &&
                Number(value) > 0 &&
                Number.isFinite(Number(value)),
            "Quantity must be positive and have at most 3 decimal places"
        ),
    reason: z.string().trim().max(1000).optional().default(""),
});

const handleError = (res, error) => {
    console.error("Inventory tools API error:", error);

    return res.status(error.statusCode || 500).json({
        success: false,
        message: error.statusCode
            ? error.message
            : "Internal server error",
    });
};

const importItems = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a CSV file using the file field",
            });
        }

        let parsedRows;

        try {
            parsedRows = parse(req.file.buffer, {
                columns: true,
                skip_empty_lines: true,
                trim: true,
                bom: true,
                relax_column_count: false,
            });
        } catch (error) {
            return res.status(400).json({
                success: false,
                message: `Invalid CSV file: ${error.message}`,
            });
        }

        if (parsedRows.length === 0) {
            return res.status(400).json({
                success: false,
                message: "The CSV file contains no data rows",
            });
        }

        if (parsedRows.length > 500) {
            return res.status(400).json({
                success: false,
                message: "A maximum of 500 item rows can be imported at once",
            });
        }

        const actualHeaders = Object.keys(parsedRows[0]);

        const missingHeaders = REQUIRED_CSV_HEADERS.filter(
            (header) => !actualHeaders.includes(header)
        );

        if (missingHeaders.length > 0) {
            return res.status(400).json({
                success: false,
                message: `CSV is missing required columns: ${missingHeaders.join(", ")}`,
            });
        }

        const results = [];

        for (let index = 0; index < parsedRows.length; index += 1) {
            const validation = itemRowSchema.safeParse(parsedRows[index]);

            if (!validation.success) {
                results.push({
                    row: index + 2,
                    success: false,
                    sku: parsedRows[index].sku || null,
                    message: validation.error.issues[0].message,
                });
            } else {
                results.push({
                    row: index + 2,
                    success: null,
                    data: validation.data,
                });
            }
        }

        const validRows = results
            .filter((result) => result.success === null)
            .map((result) => result.data);

        const imported = await inventoryToolsService.importItems(
            validRows,
            req.user
        );

        let importedIndex = 0;

        const finalResults = results.map((result) => {
            if (result.success !== null) {
                return result;
            }

            const importedResult = imported.results[importedIndex++];

            return {
                ...importedResult,
                row: result.row,
            };
        });

        const successful = finalResults.filter(
            (result) => result.success
        ).length;

        return res.status(200).json({
            success: true,
            message: "CSV import processing completed",
            data: {
                totalRows: parsedRows.length,
                imported: successful,
                failed: finalResults.length - successful,
                results: finalResults,
            },
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const createBulkReceipts = async (req, res) => {
    try {
        if (
            !Array.isArray(req.body.rows) ||
            req.body.rows.length === 0
        ) {
            return res.status(400).json({
                success: false,
                message: "rows must be a non-empty array",
            });
        }

        if (req.body.rows.length > 500) {
            return res.status(400).json({
                success: false,
                message: "A maximum of 500 receipts can be submitted at once",
            });
        }

        const validatedRows = req.body.rows.map((row, index) => {
            const validation = bulkReceiptRowSchema.safeParse(row);

            return validation.success
                ? { index, data: validation.data }
                : {
                    index,
                    error: validation.error.issues[0].message,
                };
        });

        const validRows = validatedRows
            .filter((row) => row.data)
            .map((row) => row.data);

        const processed = await inventoryToolsService.createBulkReceipts(
            validRows,
            req.user
        );

        let processedIndex = 0;

        const results = validatedRows.map((row) => {
            if (row.error) {
                return {
                    row: row.index + 1,
                    success: false,
                    message: row.error,
                };
            }

            const result = processed.results[processedIndex++];

            return {
                ...result,
                row: row.index + 1,
            };
        });

        const successful = results.filter(
            (result) => result.success
        ).length;

        return res.status(200).json({
            success: true,
            message: "Bulk receipt processing completed",
            data: {
                totalRows: req.body.rows.length,
                successful,
                failed: results.length - successful,
                results,
            },
        });
    } catch (error) {
        return handleError(res, error);
    }
};

const exportStock = async (req, res) => {
    try {
        const csv = await inventoryToolsService.exportStock(req.user);

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
            "Content-Disposition",
            'attachment; filename="inventory-stock-export.csv"'
        );

        return res.status(200).send(`\uFEFF${csv}`);
    } catch (error) {
        return handleError(res, error);
    }
};

module.exports = {
    importItems,
    createBulkReceipts,
    exportStock,
};
