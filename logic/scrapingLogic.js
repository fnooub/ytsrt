// Cài đặt: npm install node-fetch cheerio
const fetch = require('node-fetch');
const cheerio = require('cheerio');

/**
 * HÀM HELPER CHUNG: Cào dữ liệu từ Vecteezy
 * Một hàm chung để xử lý logic lặp lại khi cào các trang của Vecteezy.
 * @param {string} url - URL đầy đủ để cào dữ liệu.
 * @param {string} itemSelector - Selector CSS để tìm các mục media (ví dụ: 'li.ez-resource-grid__item').
 * @returns {Promise<Array<object>>} - Mảng các đối tượng media đã được phân tích.
 */
async function fetchVecteezyPage(url, itemSelector) {
    const results = [];
    try {
        const response = await fetch(url, {
            // Giả lập một trình duyệt cơ bản để tránh bị chặn 403
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        if (!response.ok) {
            console.error(`Lỗi HTTP! Status: ${response.status} khi fetch ${url}`);
            return [];
        }

        const html = await response.text();
        const $ = cheerio.load(html); // Tải HTML vào Cheerio

        // Lặp qua từng mục media tìm thấy
        $(itemSelector).each((i, item) => {
            // Lấy dữ liệu từ Cheerio
            const isFree = $(item).data('pro') === false;
            const schemaScript = $(item).find('script[type="application/ld+json"]').html();

            if (isFree && schemaScript) {
                try {
                    const schemaData = JSON.parse(schemaScript);

                    // Xử lý cho cả Video và Ảnh/Vector
                    if (schemaData['@type'] === 'VideoObject') {
                        results.push({
                            title: schemaData.name,
                            videoUrl: schemaData.contentUrl,
                            pageUrl: schemaData.acquireLicensePage,
                            thumbnailUrl: schemaData.thumbnailUrl
                        });
                    } else if (schemaData['@type'] === 'ImageObject') {
                        results.push({
                            title: schemaData.name,
                            // Đối với ảnh/vector, contentUrl và thumbnailUrl thường là một
                            videoUrl: null, // Không phải video
                            pageUrl: schemaData.acquireLicensePage,
                            thumbnailUrl: schemaData.contentUrl || schemaData.thumbnailUrl
                        });
                    }
                } catch (e) {
                    console.warn('Lỗi phân tích JSON từ Vecteezy (bỏ qua):', e.message);
                }
            }
        });

    } catch (error) {
        console.error(`Lỗi nghiêm trọng khi cào dữ liệu ${url}:`, error);
    }
    
    return results;
}

/**
 * Tạo một URL Vecteezy an toàn từ từ khóa.
 * @param {string} keyword - Từ khóa tìm kiếm (ví dụ: "old man").
 * @returns {string} - Một URL slug (ví dụ: "old-man").
 */
function sanitizeKeywordForUrl(keyword) {
    return keyword
        .toLowerCase()
        .replace(/[^a-z0-9\s-]/g, '') // Chỉ giữ lại chữ, số, khoảng trắng, gạch nối
        .replace(/[\s_]+/g, '-')     // Thay khoảng trắng bằng gạch nối
        .replace(/^-+|-+$/g, '');   // Xóa gạch nối ở đầu/cuối
}

/**
 * Lấy các video miễn phí từ Vecteezy.
 * (Đã di chuyển từ js/api.js của frontend)
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @returns {Promise<Array<object>>} - Mảng các đối tượng video.
 */
async function fetchVecteezyVideos(keyword) {
    const slug = sanitizeKeywordForUrl(keyword);
    if (!slug) return [];
    
    // Thêm các tham số để lọc kết quả giống như bạn đã làm
    const url = `https://www.vecteezy.com/free-videos/${slug}?license-free=true&aspect_ratio-ratio16_9=true&duration=5_120`;
    
    // Selector cho video là cụ thể hơn
    const selector = 'li.ez-resource-grid__item.ez-resource-thumb--video';

    return await fetchVecteezyPage(url, selector);
}

/**
 * Lấy các vector miễn phí từ Vecteezy.
 * (Đã di chuyển từ js/api.js của frontend)
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @returns {Promise<Array<object>>} - Mảng các đối tượng vector.
 */
async function fetchVecteezyVectors(keyword) {
    const slug = sanitizeKeywordForUrl(keyword);
    if (!slug) return [];
    
    const url = `https://www.vecteezy.com/free-vector/${slug}?license-free=true`;
    
    // Selector chung hơn cho ảnh và vector
    const selector = 'li.ez-resource-grid__item';

    return await fetchVecteezyPage(url, selector);
}

/**
 * Lấy các ảnh miễn phí từ Vecteezy.
 * (Đã di chuyển từ js/api.js của frontend)
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @returns {Promise<Array<object>>} - Mảng các đối tượng ảnh.
 */
async function fetchVecteezyPhotos(keyword) {
    const slug = sanitizeKeywordForUrl(keyword);
    if (!slug) return [];
    
    const url = `https://www.vecteezy.com/free-photos/${slug}?license-free=true`;
    
    // Selector chung hơn cho ảnh và vector
    const selector = 'li.ez-resource-grid__item';

    return await fetchVecteezyPage(url, selector);
}

// Xuất các hàm để server.js có thể sử dụng
module.exports = {
    fetchVecteezyVideos,
    fetchVecteezyVectors,
    fetchVecteezyPhotos
};