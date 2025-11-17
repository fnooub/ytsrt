// Cài đặt: npm install node-fetch
const fetch = require('node-fetch');

//=============================================================================
// TẢI "BÍ MẬT" TỪ .ENV
//=============================================================================

// 1. Tải PIXABAY KEY
const PIXABAY_API_KEY = process.env.PIXABAY_KEY;

// 2. Tải PEXELS KEYS
// Chúng ta sẽ tìm tất cả các key Pexels bạn đã định nghĩa trong .env
// Ví dụ: PEXELS_KEY_1, PEXELS_KEY_2, PEXELS_KEY_3...
const PEXELS_API_KEYS = Object.keys(process.env)
    .filter(key => key.startsWith('PEXELS_KEY_'))
    .map(key => process.env[key])
    .filter(key => key); // Lọc bỏ bất kỳ key nào rỗng

let pexelsCurrentKeyIndex = 0;

if (PEXELS_API_KEYS.length === 0) {
    console.warn('CẢNH BÁO: Không tìm thấy PEXELS_KEY_ nào trong file .env. API Pexels sẽ không hoạt động.');
}
if (!PIXABAY_API_KEY) {
    console.warn('CẢNH BÁO: Không tìm thấy PIXABAY_KEY trong file .env. API Pixabay sẽ không hoạt động.');
}

//=============================================================================
// LOGIC GỌI API PEXELS (Với xoay vòng Key)
//=============================================================================

/**
 * HÀM HELPER: Thực hiện một lệnh gọi API Pexels với logic xoay vòng key.
 * (Đã di chuyển từ js/api.js và điều chỉnh cho backend)
 * @param {string} endpoint - URL API Pexels để gọi (ví dụ: /videos/search?...)
 * @returns {Promise<object|null>} - Dữ liệu JSON từ API hoặc null nếu lỗi.
 */
async function fetchWithPexelsKeyRotation(endpoint) {
    if (PEXELS_API_KEYS.length === 0) {
        console.error('Lỗi: Không thể gọi Pexels, không có API key.');
        return null;
    }

    const PEXELS_BASE_URL = 'https://api.pexels.com';
    
    // Thử với mỗi key, bắt đầu từ key hiện tại
    for (let i = 0; i < PEXELS_API_KEYS.length; i++) {
        const keyIndex = (pexelsCurrentKeyIndex + i) % PEXELS_API_KEYS.length;
        const apiKey = PEXELS_API_KEYS[keyIndex];
        
        try {
            const response = await fetch(`${PEXELS_BASE_URL}${endpoint}`, {
                headers: { 
                    'Authorization': apiKey,
                    'User-Agent': 'NodeJS-Media-Tool-Backend' // Good practice
                }
            });

            if (response.ok) {
                // Thành công! Cập nhật index cho lần gọi tiếp theo
                pexelsCurrentKeyIndex = (keyIndex + 1) % PEXELS_API_KEYS.length;
                return await response.json();
            }

            if (response.status === 429) { // 429 = Rate Limit Exceeded
                console.warn(`Key Pexels ${keyIndex} đã hết hạn mức. Đang thử key tiếp theo...`);
                // Vòng lặp sẽ tự động thử key tiếp theo
            } else {
                console.error(`Lỗi API Pexels với key ${keyIndex} (Status: ${response.status}):`, await response.text());
                // Thử key tiếp theo
            }

        } catch (error) {
            console.error(`Lỗi mạng khi gọi Pexels với key ${keyIndex}:`, error.message);
            // Thử key tiếp theo
        }
    }

    console.error('Không thể kết nối Pexels API với tất cả các khóa.');
    return null;
}

/**
 * Tìm kiếm video trên Pexels.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @param {number} page - Số trang.
 * @returns {Promise<object>} - Kết quả từ Pexels (ví dụ: { videos: [], total_results: 0 }).
 */
async function fetchPexelsVideos(keyword, page = 1) {
    const endpoint = `/videos/search?query=${encodeURIComponent(keyword)}&orientation=landscape&size=large&per_page=30&page=${page}`;
    const data = await fetchWithPexelsKeyRotation(endpoint);
    // Trả về một cấu trúc rỗng nếu gọi lỗi, để tránh server bị crash
    return data || { videos: [], total_results: 0 };
}

/**
 * Tìm kiếm ảnh trên Pexels.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @returns {Promise<object>} - Kết quả từ Pexels (ví dụ: { photos: [], total_results: 0 }).
 */
async function fetchPexelsPhotos(keyword) {
    const endpoint = `/v1/search?query=${encodeURIComponent(keyword)}&orientation=landscape&per_page=30`;
    const data = await fetchWithPexelsKeyRotation(endpoint);
    return data || { photos: [], total_results: 0 };
}

//=============================================================================
// LOGIC GỌI API PIXABAY
//=============================================================================

/**
 * Tìm kiếm video trên Pixabay.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @param {number} page - Số trang.
 * @returns {Promise<object>} - Kết quả từ Pixabay (ví dụ: { hits: [], totalHits: 0 }).
 */
async function fetchPixabayVideos(keyword, page = 1) {
    if (!PIXABAY_API_KEY) {
        console.error('Lỗi: Không thể gọi Pixabay, không có API key.');
        return { hits: [], totalHits: 0 };
    }
    
    const endpoint = `https://pixabay.com/api/videos/?key=${PIXABAY_API_KEY}&q=${encodeURIComponent(keyword)}&video_type=film&orientation=horizontal&per_page=30&page=${page}`;
    
    try {
        const response = await fetch(endpoint);
        if (!response.ok) {
            console.error(`Lỗi API Pixabay: ${response.statusText}`);
            return { hits: [], totalHits: 0 };
        }
        return await response.json();
    } catch (error) {
        console.error('Lỗi fetch khi gọi API Pixabay:', error);
        return { hits: [], totalHits: 0 };
    }
}

// Xuất các hàm để server.js có thể sử dụng
module.exports = {
    fetchPexelsVideos,
    fetchPexelsPhotos,
    fetchPixabayVideos,
    PEXELS_API_KEYS
};