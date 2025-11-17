// Dùng node-fetch để gọi API trong môi trường Node.js
// Hãy chắc chắn bạn đã cài đặt: npm install node-fetch@2
const fetch = require('node-fetch');

//=============================================================================
// TẢI "BÍ MẬT" TỪ .ENV
//=============================================================================
// Lấy key MẶC ĐỊNH của bạn và model AI
const DEFAULT_OPENROUTER_KEY = process.env.OPENROUTER_KEY_1;
const OPENROUTER_API_MODEL = process.env.AI_MODEL_NAME || 'google/gemini-2.0-flash-001';
const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

/**
 * HÀM HELPER: Gọi OpenRouter API
 * Đã cập nhật để chấp nhận key của người dùng.
 * @param {object} payload - Toàn bộ payload (model, messages) gửi đến OpenRouter
 * @param {string | null} userKey - Key tùy chọn của người dùng (ví dụ: "sk-or-v1-...")
 * @returns {Promise<string|null>} - Văn bản trả về từ AI, hoặc null nếu lỗi
 */
async function fetchOpenRouter(payload, userKey = null) {
    
    // [LOGIC MỚI] Ưu tiên key của người dùng. Nếu không có, dùng key mặc định của bạn.
    const apiKeyToUse = userKey || DEFAULT_OPENROUTER_KEY;

    if (!apiKeyToUse) {
        console.error('Lỗi: Không có key OpenRouter nào (cả mặc định và người dùng).');
        return null; // Dừng lại nếu không có key nào
    }

    try {
        const response = await fetch(OPENROUTER_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKeyToUse}` // <-- DÙNG KEY ĐÃ CHỌN
            },
            body: JSON.stringify({
                ...payload,
                model: OPENROUTER_API_MODEL 
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({})); 
            console.error(`Lỗi OpenRouter API (Status: ${response.status}) với key: ${apiKeyToUse.substring(0, 10)}...`);
            return null;
        }

        const data = await response.json();
        
        // Trả về văn bản nội dung trực tiếp
        if (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) {
            return data.choices[0].message.content.trim();
        } else {
            console.error('Cấu trúc trả về từ OpenRouter không mong đợi:', data);
            return null;
        }

    } catch (error) {
        console.error('Lỗi nghiêm trọng khi gọi fetchOpenRouter:', error);
        return null;
    }
}

/**
 * Tối ưu hóa từ khóa SRT sang từ khóa tìm kiếm tiếng Anh.
 * @param {string} keyword - Từ khóa gốc (tiếng Việt) từ SRT.
 * @param {string | null} srtId - ID của cảnh (hiện không dùng nhưng giữ lại)
 * @param {string | null} userKey - Key tùy chọn của người dùng
 * @returns {Promise<string>} - Từ khóa đã tối ưu.
 */
async function optimizeKeywordForPexels(keyword, srtId = null, userKey = null) {
    // 1. Lấy prompt gốc từ file của bạn
    const instruction = `Bạn là một công cụ chuyên nghiệp, nhiệm vụ của bạn là phân tích văn bản tiếng Việt và rút ra các từ khóa tìm kiếm video bằng tiếng Anh.\n\n### HƯỚNG DẪN:\n1. Đọc kỹ văn bản trong phần "VĂN BẢN GỐC".\n2. Xác định 1-2 cụm từ khóa chính có tính hình ảnh cao nhất.\n3. Dịch các từ khóa đó sang tiếng Anh.\n4. Nối các từ khóa tiếng Anh bằng dấu phẩy và một khoảng trắng.\n5. Chỉ trả về chuỗi từ khóa tiếng Anh cuối cùng, không thêm bất kỳ lời giải thích hay ký tự nào khác.\n\n### VÍ DỤ:\n- VĂN BẢN GỐC: "Một ông lão gần 80 tuổi từng nằm liệt giường vì đau đầu gối."\n- OUTPUT: "elderly man 80s, knee pain"\n\n---\n### THỰC HIỆN:\nVĂN BẢN GỐC: "${keyword}"\nOUTPUT:`.trim();

    // 2. Tạo payload cho OpenRouter
    const payload = {
        messages: [
            { role: "user", content: instruction }
        ]
    };

    // 3. Gọi helper (truyền userKey xuống)
    const optimizedKeyword = await fetchOpenRouter(payload, userKey);

    // 4. Trả về kết quả (hoặc fallback về từ khóa gốc nếu lỗi)
    return optimizedKeyword || keyword; 
}

/**
 * Dịch một cụm từ tiếng Việt sang tiếng Anh.
 * @param {string} vietnameseText - Văn bản tiếng Việt.
 * @param {string | null} userKey - Key tùy chọn của người dùng
 * @returns {Promise<string>} - Văn bản tiếng Anh đã dịch.
 */
async function translateToEnglish(vietnameseText, userKey = null) {
    // 1. Lấy prompt gốc
    const instruction = `Bạn là một trợ lý dịch thuật chuyên nghiệp. Dịch cụm từ tiếng Việt sau đây sang tiếng Anh. Kết quả phải ngắn gọn, súc tích, phù hợp để làm từ khóa tìm kiếm media (video/ảnh). Chỉ trả về duy nhất chuỗi tiếng Anh đã dịch, không thêm bất kỳ lời giải thích hay định dạng nào khác.\n\n### VÍ DỤ:\n- VĂN BẢN GỐC: "chó"\n- OUTPUT: "dog"\n\n--\n### THỰC HIỆN:\nVĂN BẢN GỐC: "${vietnameseText}"\nOUTPUT:`.trim();

    // 2. Tạo payload
    const payload = {
        messages: [
            { role: "user", content: instruction }
        ]
    };
    
    // 3. Gọi helper (truyền userKey xuống)
    const translatedText = await fetchOpenRouter(payload, userKey);

    // 4. Trả về (fallback về text gốc nếu lỗi)
    return translatedText || vietnameseText; 
}

/**
 * Gợi ý một từ khóa mới dựa trên lịch sử đã tạo.
 * @param {string} vietnameseText - Văn bản SRT gốc.
 * @param {Array<string>} history - Mảng các từ khóa đã dùng.
 * @param {string | null} userKey - Key tùy chọn của người dùng
 * @returns {Promise<string|null>} - Từ khóa mới, hoặc null nếu lỗi.
 */
async function getNewKeywordSuggestion(vietnameseText, history = [], userKey = null) {
    // 1. Lấy prompt gốc
    const instruction = `Bạn là một chuyên gia sáng tạo, nhiệm vụ của bạn là phân tích văn bản và gợi ý các từ khóa tìm kiếm media (video/ảnh) bằng tiếng Anh.\n\n### HƯỚNG DẪN:\n1.  Đọc kỹ "VĂN BẢN GỐC".\n2.  Xem lại "CÁC TỪ KHÓA ĐÃ TẠO" để không bị lặp lại ý tưởng.\n3.  Xác định 1 cụm từ khóa chính ngắn gọn có tính hình ảnh cao nhất khác từ khoá đã tạo (ví dụ: y tế, sức khoẻ, người cao tuổi, thực phẩm, hành động, cảm xúc).\n4.  Chỉ trả về chuỗi từ khóa tiếng Anh cuối cùng.\n\n### VÍ DỤ:\n- VĂN BẢN GỐC: "Một ông lão gần 80 tuổi từng nằm liệt giường vì đau đầu gối."\n- CÁC TỪ KHÓA ĐÃ TẠO: "elderly man 80s"\n- OUTPUT: "knee pain"\n\n---\n### THỰC HIỆN:\nVĂN BẢN GỐC: "${vietnameseText}"\nCÁC TỪ KHÓA ĐÃ TẠO: "${history.join('; ')}"\nOUTPUT:`.trim();

    // 2. Tạo payload
    const payload = {
        messages: [
            { role: "user", content: instruction }
        ]
    };

    // 3. Gọi helper (truyền userKey xuống)
    const newKeywords = await fetchOpenRouter(payload, userKey);

    // 4. Trả về (logic cũ: kiểm tra trùng lặp)
    if (newKeywords && !history.includes(newKeywords)) {
        return newKeywords;
    } else {
        return null; // Không tìm thấy hoặc bị trùng
    }
}


// Xuất các hàm này ra để file `server.js` có thể sử dụng
module.exports = {
    optimizeKeywordForPexels,
    translateToEnglish,
    getNewKeywordSuggestion
};