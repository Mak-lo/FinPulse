import { PaddleOCR } from "https://cdn.jsdelivr.net/npm/@paddleocr/paddleocr-js@0.4.2/+esm";

// Receipt scanner elements
const receiptImage = document.getElementById("receiptImage");
const scanButton = document.getElementById("scanReceiptButton");
const ocrStatus = document.getElementById("ocrStatus");
const receiptText = document.getElementById("receiptText");
const receiptPreview = document.getElementById("receiptPreview");
const dialog = document.getElementById("receiptReviewDialog");

const merchantInput = document.getElementById("reviewMerchant");
const amountInput = document.getElementById("reviewAmount");
const dateInput = document.getElementById("reviewDate");
const descriptionInput = document.getElementById("reviewDescription");
const categoryInput = document.getElementById("reviewCategory");

const closeDialogButton = document.getElementById("closeReceiptDialog");
const cancelButton = document.getElementById("cancelReceiptButton");
const confirmButton = document.getElementById("confirmReceiptButton");

const expenseForm = document.getElementById("expenseForm");
const expenseAmount = document.getElementById("expenseAmount");
const expenseCategory = document.getElementById("expenseCategory");
const expenseDescription = document.getElementById("expenseDescription");
const expenseDate = document.getElementById("expenseDate");

let ocrEngine = null;

// Start the OCR engine only once
const getOCREngine = async () => {
    if (ocrEngine) {
        return ocrEngine;
    }

    ocrStatus.textContent = "Loading receipt scanner...";

    ocrEngine = await PaddleOCR.create({
        lang: "en",
        ocrVersion: "PP-OCRv6",
        ortOptions: {
            backend: "wasm"
        }
    });

    return ocrEngine;
};

// Find the receipt (the largest pale area) so users don't need to crop
const findReceiptArea = (data, width, height) => {
    const isPaper = (i) => {
        const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
        const low = Math.min(r, g, b);
        return low > 120 && Math.max(r, g, b) - low < 50;
    };

    const seen = new Uint8Array(width * height);
    let best = null;

    for (let start = 0; start < width * height; start++) {
        if (seen[start] || !isPaper(start)) continue;

        const stack = [start];
        seen[start] = 1;
        let size = 0, left = width, right = 0, top = height, bottom = 0;

        while (stack.length) {
            const i = stack.pop();
            const x = i % width;
            const y = Math.floor(i / width);

            size++;
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);

            const neighbours = [
                x > 0 ? i - 1 : -1,
                x < width - 1 ? i + 1 : -1,
                y > 0 ? i - width : -1,
                y < height - 1 ? i + width : -1
            ];

            for (const n of neighbours) {
                if (n >= 0 && !seen[n] && isPaper(n)) {
                    seen[n] = 1;
                    stack.push(n);
                }
            }
        }

        if (!best || size > best.size) {
            best = { size, left, right, top, bottom };
        }
    }

    // If no clear receipt is found, keep the whole photo
    if (!best || best.size < width * height * 0.15) {
        return { x: 0, y: 0, width, height };
    }

    const margin = Math.round(Math.max(width, height) * 0.01);
    const x = Math.max(0, best.left - margin);
    const y = Math.max(0, best.top - margin);

    return {
        x,
        y,
        width: Math.min(width, best.right + 1 + margin) - x,
        height: Math.min(height, best.bottom + 1 + margin) - y
    };
};

// Prepare the receipt at a readable size
const createReceiptCanvas = async (file) => {
    const image = await createImageBitmap(file);

    // Look for the receipt on a small copy, which is much faster
    const shrink = Math.min(1, 500 / Math.max(image.width, image.height));
    const small = document.createElement("canvas");
    small.width = Math.round(image.width * shrink);
    small.height = Math.round(image.height * shrink);

    const smallContext = small.getContext("2d", {
        willReadFrequently: true
    });

    smallContext.drawImage(image, 0, 0, small.width, small.height);

    const area = findReceiptArea(
        smallContext.getImageData(0, 0, small.width, small.height).data,
        small.width,
        small.height
    );

    const cropX = area.x / shrink;
    const cropY = area.y / shrink;
    const cropWidth = area.width / shrink;
    const cropHeight = area.height / shrink;

    const maxDimension = 2000;
    const scale = Math.min(
        2,
        maxDimension / Math.max(cropWidth, cropHeight)
    );

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(cropWidth * scale);
    canvas.height = Math.round(cropHeight * scale);

    const context = canvas.getContext("2d", {
        willReadFrequently: true
    });

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    context.drawImage(
        image,
        cropX,
        cropY,
        cropWidth,
        cropHeight,
        0,
        0,
        canvas.width,
        canvas.height
    );

    image.close();

    return canvas;
};

// Create a clearer grayscale version
const createEnhancedCanvas = (sourceCanvas) => {
    const canvas = document.createElement("canvas");
    canvas.width = sourceCanvas.width;
    canvas.height = sourceCanvas.height;

    const context = canvas.getContext("2d", {
        willReadFrequently: true
    });

    context.drawImage(sourceCanvas, 0, 0);

    const imageData = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height
    );

    const pixels = imageData.data;

    for (let i = 0; i < pixels.length; i += 4) {
        const grey =
            pixels[i] * 0.299 +
            pixels[i + 1] * 0.587 +
            pixels[i + 2] * 0.114;

        const enhanced = Math.max(
            0,
            Math.min(255, (grey - 128) * 1.5 + 128)
        );

        pixels[i] = enhanced;
        pixels[i + 1] = enhanced;
        pixels[i + 2] = enhanced;
    }

    context.putImageData(imageData, 0, 0);

    return canvas;
};

// Read the text returned by PaddleOCR
const getOCRText = (result) => {
    if (!result || !Array.isArray(result.items)) {
        return "";
    }

    return result.items
        .map(item => item.text || "")
        .filter(Boolean)
        .join("\n");
};

// Calculate average recognition confidence
const getConfidence = (result) => {
    if (!result || !Array.isArray(result.items) || !result.items.length) {
        return 0;
    }

    const scores = result.items
        .map(item => Number(item.score))
        .filter(score => Number.isFinite(score));

    if (!scores.length) {
        return 0;
    }

    return scores.reduce((total, score) => total + score, 0) / scores.length;
};

// Choose the OCR result with the strongest readable output
const chooseBestResult = (results) => {
    let bestResult = null;
    let bestScore = -1;

    for (const result of results) {
        const text = getOCRText(result);
        const confidence = getConfidence(result);

        const readableCharacters = (text.match(/[a-z0-9]/gi) || []).length;
        const usefulLines = text
            .split("\n")
            .filter(line => line.trim().length > 2).length;

        const score =
            confidence * 100 +
            Math.min(readableCharacters, 200) * 0.15 +
            Math.min(usefulLines, 30) * 0.5;

        if (text.trim() && score > bestScore) {
            bestScore = score;
            bestResult = result;
        }
    }

    return bestResult;
};

// Clean common OCR noise
const cleanLine = (line) => {
    return line
        .replace(/[|]/g, "I")
        .replace(/\s+/g, " ")
        .trim();
};

// Find the merchant name
const extractMerchant = (text) => {
    const ignoredWords = [
        "receipt",
        "invoice",
        "tax invoice",
        "date",
        "time",
        "cashier",
        "customer",
        "address",
        "telephone",
        "phone",
        "vat",
        "tax",
        "total",
        "subtotal",
        "change",
        "payment",
        "cash",
        "card",
        "tender",
        "thank you",
        "www.",
        "http"
    ];

    const lines = text
        .split("\n")
        .map(cleanLine)
        .filter(line => line.length >= 2 && line.length <= 55);

    for (const line of lines.slice(0, 12)) {
        const lowerLine = line.toLowerCase();

        if (ignoredWords.some(word => lowerLine.includes(word))) {
            continue;
        }

        if (/^\d+$/.test(line)) {
            continue;
        }

        if (/^[^a-z]*$/i.test(line)) {
            continue;
        }

        return line;
    }

    return "";
};

// Convert an amount into a standard decimal number
const parseReceiptAmount = (value) => {
    let amount = value.replace(/[^\d.,]/g, "").replace(/\s/g, "");

    if (!/\d/.test(amount)) {
        return null;
    }

    const lastComma = amount.lastIndexOf(",");
    const lastDot = amount.lastIndexOf(".");

    if (lastComma !== -1 && lastDot !== -1) {
        if (lastComma > lastDot) {
            amount = amount.replace(/\./g, "").replace(",", ".");
        } else {
            amount = amount.replace(/,/g, "");
        }
    } else if (lastComma !== -1) {
        const decimalLength = amount.length - lastComma - 1;

        amount = decimalLength === 2
            ? amount.replace(",", ".")
            : amount.replace(/,/g, "");
    } else if (lastDot !== -1) {
        const decimalLength = amount.length - lastDot - 1;

        if (decimalLength !== 2) {
            amount = amount.replace(/\./g, "");
        }
    }

    const number = Number(amount);

    if (!Number.isFinite(number) || number <= 0) {
        return null;
    }

    return number.toFixed(2);
};

// Extract possible amounts from a receipt line
const getAmountsFromLine = (line) => {
    const matches = line.match(
        /(?:[$€£¥₹RrZzKkWwPp]\s*)?\d[\d\s,]*(?:[.,]\d{2})?/g
    ) || [];

    return matches
        .map(value => parseReceiptAmount(value))
        .filter(value => value !== null);
};

// Find the final amount payable
const extractReceiptAmount = (text) => {
    const lines = text
        .split("\n")
        .map(cleanLine)
        .filter(Boolean);

    const preferredLabels = [
        "grand total",
        "total due",
        "total payable",
        "amount payable",
        "amount due",
        "total to pay",
        "balance due",
        "sale total",
        "total"
    ];

    const excludedLabels = [
        "subtotal",
        "sub total",
        "vat",
        "tax",
        "discount",
        "change",
        "cash received",
        "tender",
        "phone",
        "telephone",
        "date",
        "time",
        "quantity",
        "qty",
        "unit price"
    ];

    // Check labelled totals first
    for (const label of preferredLabels) {
        for (const [index, line] of lines.entries()) {
            const lowerLine = line.toLowerCase();

            if (!lowerLine.includes(label)) {
                continue;
            }

            if (
                excludedLabels.some(word =>
                    word !== "total" && lowerLine.includes(word)
                )
            ) {
                continue;
            }

            let amounts = getAmountsFromLine(line);

            // The value is often read as a separate line, after its label
            const nextLine = lines[index + 1] || "";

            if (!amounts.length && /^(US\$|ZWG|[$€£R])?\s*\d[\d\s,.]*$/i.test(nextLine)) {
                amounts = getAmountsFromLine(nextLine);
            }

            if (amounts.length) {
                return amounts[amounts.length - 1];
            }
        }
    }

    // Check remaining lines if no labelled total was found
    const possibleAmounts = [];

    for (const line of lines) {
        const lowerLine = line.toLowerCase();

        if (
            excludedLabels.some(word => lowerLine.includes(word)) ||
            /\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(line)
        ) {
            continue;
        }

        // Only accept numbers that look like money, not plates or phone numbers
        const money = line.match(
            /(?:US\$|ZWG|[$€£]|\bR)\s*\d[\d,]*(?:\.\d{2})?|\b\d[\d,]*[.,]\d{2}\b/gi
        ) || [];

        possibleAmounts.push(
            ...money.map(parseReceiptAmount).filter(value => value !== null)
        );
    }

    if (!possibleAmounts.length) {
        return "";
    }

    return possibleAmounts
        .map(Number)
        .sort((a, b) => b - a)[0]
        .toFixed(2);
};

// Extract the transaction date

const extractReceiptDate = (text) => {
    const monthNames = {
        jan: "01", january: "01",
        feb: "02", february: "02",
        mar: "03", march: "03",
        apr: "04", april: "04",
        may: "05",
        jun: "06", june: "06",
        jul: "07", july: "07",
        aug: "08", august: "08",
        sep: "09", sept: "09", september: "09",
        oct: "10", october: "10",
        nov: "11", november: "11",
        dec: "12", december: "12"
    };

    const validDate = (day, month, year) => {
        const date = new Date(Date.UTC(year, month - 1, day));

        if (
            date.getUTCFullYear() !== year ||
            date.getUTCMonth() !== month - 1 ||
            date.getUTCDate() !== day
        ) {
            return "";
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    };

    const expandYear = (year) => {
        if (year.length === 2) {
            return Number(year) >= 50
                ? 1900 + Number(year)
                : 2000 + Number(year);
        }

        return Number(year);
    };

    // Day/month/year: 18/12/26, 18-12-2026, 18.12.2026
    const numericDate = text.match(
        /\b(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\b/
    );

    if (numericDate) {
        const day = Number(numericDate[1]);
        const month = Number(numericDate[2]);
        const year = expandYear(numericDate[3]);

        const result = validDate(day, month, year);
        if (result) return result;
    }

    // Year/month/day: 2026-12-18
    const isoDate = text.match(
        /\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/
    );

    if (isoDate) {
        const result = validDate(
            Number(isoDate[3]),
            Number(isoDate[2]),
            Number(isoDate[1])
        );

        if (result) return result;
    }

    // Day month year: 18 Dec 2026
    const dayFirst = text.match(
        /\b(\d{1,2})\s+([A-Za-z]+)\s*,?\s+(\d{2}|\d{4})\b/i
    );

    if (dayFirst) {
        const month = monthNames[dayFirst[2].toLowerCase()];

        if (month) {
            const result = validDate(
                Number(dayFirst[1]),
                Number(month),
                expandYear(dayFirst[3])
            );

            if (result) return result;
        }
    }

    // Month day year: Dec 18, 2026
    const monthFirst = text.match(
        /\b([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{2}|\d{4})\b/i
    );

    if (monthFirst) {
        const month = monthNames[monthFirst[1].toLowerCase()];

        if (month) {
            const result = validDate(
                Number(monthFirst[2]),
                Number(month),
                expandYear(monthFirst[3])
            );

            if (result) return result;
        }
    }

    return "";
};


// Suggest a category from the receipt text
const suggestCategory = (text) => {
    const lowerText = text.toLowerCase();

    if (/grocery|supermarket|food|vegetable|fruit|meat|bakery/.test(lowerText)) {
        return "Groceries";
    }

    if (/toll|zinara|parking|fuel|petrol|diesel|taxi|uber|bus|transport/.test(lowerText)) {
        return "Transport";
    }

    if (/pharmacy|hospital|clinic|medical|doctor/.test(lowerText)) {
        return "Healthcare";
    }

    if (/school|university|college|bookshop|stationery/.test(lowerText)) {
        return "Education";
    }

    if (/cinema|movie|game|restaurant|cafe|entertainment/.test(lowerText)) {
        return "Entertainment";
    }

    if (/electricity|water bill|internet|airtime|utility/.test(lowerText)) {
        return "Utilities";
    }

    return "Other";
};

// Show the extracted information for review
const showReview = (text) => {
    const merchant = extractMerchant(text);
    const amount = extractReceiptAmount(text);
    const date = extractReceiptDate(text);
    const category = suggestCategory(text);

    merchantInput.value = merchant;
    amountInput.value = amount;
    dateInput.value = date || new Date().toISOString().split("T")[0];

    descriptionInput.value = merchant
        ? `Receipt - ${merchant}`
        : "Receipt expense";

    // Copy the available expense categories into the receipt dropdown
categoryInput.innerHTML = "";

Array.from(expenseCategory.options).forEach(option => {
    if (option.value) {
        categoryInput.appendChild(option.cloneNode(true));
    }
});

// Select the suggested category, or Other if it is available
const matchingOption = Array.from(categoryInput.options).find(
    option => option.textContent.trim().toLowerCase() === category.toLowerCase()
);

const otherOption = Array.from(categoryInput.options).find(
    option => option.textContent.trim().toLowerCase() === "other"
);

if (matchingOption) {
    categoryInput.value = matchingOption.value;
} else if (otherOption) {
    categoryInput.value = otherOption.value;
}

    dialog.showModal();

   ocrStatus.textContent = "Receipt scanned successfully.";
};

// Scan the selected receipt
const scanReceipt = async () => {
    const file = receiptImage.files[0];

    if (!file) {
        ocrStatus.textContent = "Please select a receipt image first.";
        return;
    }

    if (!file.type.startsWith("image/")) {
        ocrStatus.textContent = "Please select a valid image file.";
        return;
    }

    scanButton.disabled = true;

    try {
        ocrStatus.textContent = "Preparing receipt image...";

        const engine = await getOCREngine();

        const originalCanvas = await createReceiptCanvas(file);

        ocrStatus.textContent = "Reading receipt. Please wait...";

        let [bestResult] = await engine.predict(originalCanvas);

        // Only retry if the first pass was poor
        if (!getOCRText(bestResult).trim() || getConfidence(bestResult) < 0.8) {
            const [retry] = await engine.predict(
                createEnhancedCanvas(originalCanvas)
            );
            bestResult = chooseBestResult([bestResult, retry]);
        }

        if (!bestResult) {
            throw new Error("No readable text was found on this receipt.");
        }

        const extractedText = getOCRText(bestResult);

        if (!extractedText.trim()) {
            throw new Error("The receipt text could not be recognised.");
        }

       // receiptText.value = extractedText; for testing purposes to see OCR

        showReview(extractedText);

    } catch (error) {
        console.error("Receipt scanning error:", error);

        ocrStatus.textContent =
            error.message || "Could not scan this receipt. Please try another image.";

    } finally {
        scanButton.disabled = false;
    }
};

// Transfer reviewed details to the expense form
const saveReceiptExpense = () => {
    const amount = Number(amountInput.value);

    if (!amount || amount <= 0) {
        alert("Please enter a valid receipt amount.");
        amountInput.focus();
        return;
    }

    if (!categoryInput.value) {
        alert("Please select an expense category.");
        categoryInput.focus();
        return;
    }

    expenseAmount.value = amount.toFixed(2);
    expenseCategory.value = categoryInput.value;

    expenseDescription.value = descriptionInput.value.trim()
        ? descriptionInput.value.trim()
        : merchantInput.value.trim();

    expenseDate.value = dateInput.value;

    dialog.close();

    expenseForm.requestSubmit();
};

// Preview the selected receipt
receiptImage.addEventListener("change", () => {
    const file = receiptImage.files[0];

    if (!file) {
        receiptPreview.style.display = "none";
        return;
    }

    const imageUrl = URL.createObjectURL(file);

    receiptPreview.src = imageUrl;
    receiptPreview.style.display = "block";

    receiptPreview.onload = () => {
        URL.revokeObjectURL(imageUrl);
    };

    ocrStatus.textContent = "Receipt selected. Click Scan Receipt to continue.";
});

// Scanner buttons
scanButton.addEventListener("click", scanReceipt);

closeDialogButton.addEventListener("click", () => {
    dialog.close();
});

cancelButton.addEventListener("click", () => {
    dialog.close();
});

confirmButton.addEventListener("click", saveReceiptExpense);