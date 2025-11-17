//=============================================================================
// HÀM HỖ TRỢ PHÂN TÍCH TỪ NGỮ
// (Đã di chuyển từ js/utils.js)
//=============================================================================

/**
 * Chuyển đổi một từ thành dạng số ít (đơn giản).
 * @param {string} word - Từ cần chuyển đổi.
 * @returns {string} Từ ở dạng số ít.
 */
function singularize(word) {
    if (word.endsWith('ies')) return word.replace(/ies$/, 'y');
    if (word.endsWith('es')) return word.replace(/es$/, '');
    if (word.endsWith('s')) return word.slice(0, -1);
    return word;
}

/**
 * Tính khoảng cách Levenshtein (độ sai khác) giữa hai chuỗi.
 * @param {string} a - Chuỗi thứ nhất.
 * @param {string} b - Chuỗi thứ hai.
 * @returns {number} Khoảng cách Levenshtein.
 */
function levenshtein(a, b) {
    const matrix = Array(b.length + 1).fill(null).map(() => Array(a.length + 1).fill(null));

    for (let i = 0; i <= a.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= b.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= b.length; j++) {
        for (let i = 1; i <= a.length; i++) {
            const indicator = a[i - 1] === b[j - 1] ? 0 : 1;
            matrix[j][i] = Math.min(
                matrix[j][i - 1] + 1,     // Deletion
                matrix[j - 1][i] + 1,     // Insertion
                matrix[j - 1][i - 1] + indicator // Substitution
            );
        }
    }
    return matrix[b.length][a.length];
}

/**
 * Rút gọn từ về dạng gốc (stemming) đơn giản.
 * @param {string} word - Từ cần rút gọn.
 * @returns {string} Từ đã rút gọn.
 */
function stem(word) {
    const irregular = {'drank': 'drink', 'ate': 'eat'};
    if (irregular[word]) return irregular[word];

    if (word.endsWith('ing')) return word.replace(/ing$/, '');
    if (word.endsWith('ed')) return word.replace(/ed$/, '');
    if (word.endsWith('es')) return word.replace(/es$/, '');
    if (word.endsWith('s')) return word.slice(0, -1);
    
    return word;
}

//=============================================================================
// LOGIC THUẬT TOÁN "FIND BEST MATCH"
// (Đã di chuyển từ js/utils.js)
//=============================================================================

// Từ điển đồng nghĩa và các từ liên quan
const SYNONYMS = {'cook': 'cook', 'cooking': 'cook'};
const SENIOR_RELATED_WORDS = ['senior', 'elderly', 'older adults', 'geriatric', 'retirees', 'old folks', 'veterans'];

/**
 * Hàm chung để tính điểm so khớp giữa từ khóa và một tiêu đề/URL.
 * @param {string} keyword - Từ khóa tìm kiếm (ví dụ: "old man").
 * @param {string} textToCompare - Chuỗi để so sánh (ví dụ: URL hoặc tiêu đề).
 * @returns {{score: number, hasSeniorRelated: boolean}} - Điểm số và cờ.
 */
function calculateMatchScore(keyword, textToCompare) {
    // Chuẩn hóa chuỗi so sánh
    const urlParts = (textToCompare || '')
        .replace(/-/g, ' ')
        .toLowerCase()
        .split(/\s+/)
        .filter(word => word);

    let matchCount = 0;
    let fuzzyScore = 0;
    let hasSeniorRelated = false;

    // 1. Tính điểm
    keyword.toLowerCase().split(/\s+/).forEach(kw => {
        const normalizedKw = stem(singularize(SYNONYMS[kw] || kw));
        urlParts.forEach(uw => {
            const normalizedUw = stem(singularize(SYNONYMS[uw] || uw));
            
            if (normalizedKw === normalizedUw) {
                matchCount += 2; // Điểm cao cho khớp chính xác
            } else {
                const distance = levenshtein(normalizedKw, normalizedUw);
                // Khớp mờ nếu từ đủ giống nhau
                if (distance <= Math.min(normalizedKw.length, normalizedUw.length) / 2) {
                    fuzzyScore += 1 / (distance + 1);
                }
            }
        });
    });

    // 2. Kiểm tra cờ "senior"
    if (SENIOR_RELATED_WORDS.some(sw => urlParts.includes(sw) || urlParts.includes(singularize(sw)))) {
        hasSeniorRelated = true;
    }

    return { score: matchCount + fuzzyScore, hasSeniorRelated };
}

/**
 * Tìm kiếm video Pexels phù hợp nhất dựa trên từ khóa.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @param {Array<Object>} videos - Mảng các đối tượng video Pexels.
 * @returns {{video: Object|null, level: number}} Video phù hợp nhất và mức độ khớp.
 */
function findBestMatchingVideo(keyword, videos) {
    if (!videos || videos.length === 0) return { video: null, level: 3 };

    const scoredVideos = videos.map(video => {
        // Pexels: So sánh với URL
        const textToCompare = video.url.split('/video/')[1] || '';
        const { score, hasSeniorRelated } = calculateMatchScore(keyword, textToCompare);
        return { video, score, hasSeniorRelated };
    });

    scoredVideos.sort((a, b) => b.score - a.score);

    const maxScore = scoredVideos[0].score;
    if (maxScore > 0) return { video: scoredVideos[0].video, level: 1 };

    const seniorVideos = scoredVideos.filter(v => v.hasSeniorRelated);
    if (seniorVideos.length > 0) return { video: seniorVideos[0].video, level: 2 };

    return { video: videos[0] || null, level: 3 };
}

/**
 * Tìm kiếm ảnh Pexels phù hợp nhất dựa trên từ khóa.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @param {Array<Object>} photos - Mảng các đối tượng ảnh Pexels.
 * @returns {{photo: Object|null, level: number}} Ảnh phù hợp nhất và mức độ khớp.
 */
function findBestMatchingPhoto(keyword, photos) {
    if (!photos || photos.length === 0) return { photo: null, level: 3 };

    const scoredPhotos = photos.map(photo => {
        // Pexels: So sánh với URL
        const textToCompare = photo.url.split('/photo/')[1] || '';
        const { score, hasSeniorRelated } = calculateMatchScore(keyword, textToCompare);
        return { photo, score, hasSeniorRelated };
    });

    scoredPhotos.sort((a, b) => b.score - a.score);

    const maxScore = scoredPhotos[0].score;
    if (maxScore > 0) return { photo: scoredPhotos[0].photo, level: 1 };

    const seniorPhotos = scoredPhotos.filter(p => p.hasSeniorRelated);
    if (seniorPhotos.length > 0) return { photo: seniorPhotos[0].photo, level: 2 };

    return { photo: photos[0] || null, level: 3 };
}

/**
 * Tìm kiếm video Vecteezy phù hợp nhất dựa trên từ khóa.
 * @param {string} keyword - Từ khóa tìm kiếm.
 * @param {Array<Object>} videos - Mảng các đối tượng video từ Vecteezy.
 * @returns {{video: Object|null, level: number}} Video phù hợp nhất và mức độ khớp.
 */
function findBestMatchingVecteezyVideo(keyword, videos) {
    if (!videos || videos.length === 0) return { video: null, level: 3 };

    const scoredVideos = videos.map(video => {
        // Vecteezy: So sánh với tiêu đề (title)
        const textToCompare = video.title || '';
        const { score, hasSeniorRelated } = calculateMatchScore(keyword, textToCompare);
        return { video, score, hasSeniorRelated };
    });

    scoredVideos.sort((a, b) => b.score - a.score);
    
    const maxScore = scoredVideos[0].score;
    if (maxScore > 0) return { video: scoredVideos[0].video, level: 1 };

    const seniorVideos = scoredVideos.filter(v => v.hasSeniorRelated);
    if (seniorVideos.length > 0) return { video: seniorVideos[0].video, level: 2 };
    
    return { video: videos[0] || null, level: 3 };
}

// Xuất các hàm này ra để file `server.js` có thể sử dụng
module.exports = {
    findBestMatchingVideo,
    findBestMatchingPhoto,
    findBestMatchingVecteezyVideo
};