document.addEventListener('DOMContentLoaded', function() {
    const photoInput = document.getElementById('photoInput');
    const uploadArea = document.getElementById('uploadArea');
    const imagePreview = document.getElementById('imagePreview');
    const previewImg = document.getElementById('previewImg');
    const removeImage = document.getElementById('removeImage');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const analyzeText = document.querySelector('.analyze-text');
    const analyzeLoading = document.querySelector('.analyze-loading');
    const resultsPanel = document.getElementById('resultsPanel');

    const caloriesEl = document.getElementById('calories');
    const proteinEl = document.getElementById('protein');
    const carbsEl = document.getElementById('carbs');
    const fatEl = document.getElementById('fat');
    const totalCaloriesEl = document.getElementById('totalCalories');

    // Handle file input change
    photoInput.addEventListener('change', handleFileSelect);

    // Handle drag and drop
    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        uploadArea.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });

    // Handle remove image
    removeImage.addEventListener('click', function() {
        clearImage();
    });

    // Handle analyze button
    analyzeBtn.addEventListener('click', function() {
        if (!photoInput.files[0]) return;

        analyzeImage();
    });

    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            handleFile(file);
        }
    }

    function handleFile(file) {
        if (!file.type.startsWith('image/')) {
            alert('請選擇圖片文件');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            previewImg.src = e.target.result;
            uploadArea.style.display = 'none';
            imagePreview.style.display = 'block';
            analyzeBtn.disabled = false;

            // Clear previous results
            resultsPanel.style.display = 'none';
            resultsPanel.classList.remove('show');
        };
        reader.readAsDataURL(file);
    }

    function clearImage() {
        uploadArea.style.display = 'block';
        imagePreview.style.display = 'none';
        photoInput.value = '';
        analyzeBtn.disabled = true;

        // Clear results
        resultsPanel.style.display = 'none';
        resultsPanel.classList.remove('show');
    }

    function analyzeImage() {
        // Show loading state
        analyzeText.style.display = 'none';
        analyzeLoading.style.display = 'inline';
        analyzeBtn.disabled = true;

        // Get the uploaded file
        const file = photoInput.files[0];
        if (!file) {
            // Reset button state if no file
            analyzeText.style.display = 'inline';
            analyzeLoading.style.display = 'none';
            analyzeBtn.disabled = false;
            return;
        }

        // Send image to webhook - ONLY use n8n webhook data
        console.log('Starting image analysis and webhook upload...');
        sendImageToWebhook(file).then(response => {
            console.log('Full webhook response:', JSON.stringify(response, null, 2));

            // Check if response exists
            if (!response) {
                console.error('❌ No response from webhook');
                showErrorMessage('分析失敗：伺服器沒有回應，請重試。');
                return;
            }

            // Check if response is an array (common n8n format)
            let actualResponse = response;
            if (Array.isArray(response)) {
                console.log('📄 Response is an array, using first element');
                if (response.length > 0) {
                    actualResponse = response[0];
                } else {
                    console.error('❌ Empty array response from webhook');
                    showErrorMessage('分析失敗：伺服器返回空數據，請重試。');
                    return;
                }
            }

            // Check if response has "output" key (n8n format)
            if (actualResponse && actualResponse.output) {
                console.log('📄 Found "output" key in response');
                console.log('📄 Output type:', typeof actualResponse.output);
                console.log('📄 Output is array:', Array.isArray(actualResponse.output));
                console.log('📄 Output keys:', Object.keys(actualResponse.output || {}));

                actualResponse = actualResponse.output;

                // If output is still an array, get the first element
                if (Array.isArray(actualResponse) && actualResponse.length > 0) {
                    console.log('📄 Output is array, using first element');
                    console.log('📄 First element keys:', Object.keys(actualResponse[0] || {}));
                    actualResponse = actualResponse[0];
                }
            }

            // Handle special n8n object format where data might be in numbered keys
            if (actualResponse && typeof actualResponse === 'object' && !actualResponse.totals) {
                const keys = Object.keys(actualResponse);
                console.log('📄 Checking for numbered keys:', keys);

                // Look for numbered keys (0, 1, 2, etc.) or specific n8n patterns
                for (const key of keys) {
                    if (actualResponse[key] && typeof actualResponse[key] === 'object') {
                        // Check if this key contains totals data
                        if (actualResponse[key].totals) {
                            console.log(`📄 Found totals data in key "${key}"`);
                            actualResponse = actualResponse[key];
                            break;
                        }
                        // Check if this key contains direct nutrition values
                        else if (actualResponse[key].calories_kcal ||
                                actualResponse[key].total_calories ||
                                (typeof actualResponse[key].calories_kcal === 'number')) {
                            console.log(`📄 Found direct nutrition data in key "${key}"`);
                            actualResponse = actualResponse[key];
                            break;
                        }
                    }
                }
            }

            console.log('Processed response:', actualResponse);
            console.log('Response type:', typeof actualResponse);
            console.log('Response keys:', Object.keys(actualResponse || {}));

            // Check multiple possible response formats
            let totalsData = null;
            let mealSummaryData = null;

            // Format 1: Direct totals format
            if (actualResponse.totals) {
                totalsData = actualResponse.totals;
                mealSummaryData = actualResponse.mealSummary;
                console.log('📄 Using direct totals format');
            }
            // Format 2: Check if response is wrapped (e.g., response.data)
            else if (actualResponse.data && actualResponse.data.totals) {
                totalsData = actualResponse.data.totals;
                mealSummaryData = actualResponse.data.mealSummary;
                console.log('📄 Using wrapped data format');
            }
            // Format 3: Check if totals are at root level with different names
            else if (actualResponse.calories_kcal || actualResponse.total_calories) {
                totalsData = {
                    calories_kcal: actualResponse.calories_kcal || actualResponse.total_calories,
                    protein_g: actualResponse.protein_g || actualResponse.total_protein,
                    carbs_g: actualResponse.carbs_g || actualResponse.total_carbs,
                    fat_g: actualResponse.fat_g || actualResponse.total_fat
                };
                mealSummaryData = actualResponse.mealSummary || actualResponse.summary;
                console.log('📄 Using root level format');
            }

            // Validate totals data
            if (totalsData &&
                typeof totalsData.calories_kcal === 'number' &&
                typeof totalsData.protein_g === 'number' &&
                typeof totalsData.carbs_g === 'number' &&
                typeof totalsData.fat_g === 'number') {

                // Extract nutrition data from webhook
                const nutritionData = {
                    calories: Math.round(totalsData.calories_kcal),
                    protein: Math.round(totalsData.protein_g),
                    carbs: Math.round(totalsData.carbs_g),
                    fat: Math.round(totalsData.fat_g)
                };

                console.log('✅ Successfully parsed nutrition data from webhook');
                console.log('📊 Totals:', nutritionData);
                console.log('📝 Meal Summary:', mealSummaryData);

                // Display results with webhook data
                displayResults(nutritionData, {
                    items: actualResponse.items || actualResponse.data?.items,
                    mealSummary: mealSummaryData || {}
                });
            } else {
                // Show detailed error for debugging
                console.error('❌ Invalid webhook response format');
                console.error('Original response type:', typeof response);
                console.error('Is array:', Array.isArray(response));
                console.error('Available keys in original response:', Object.keys(response));
                console.error('Available keys in processed response:', Object.keys(actualResponse || {}));
                console.error('Totals data found:', totalsData);
                console.error('Expected format: { totals: { calories_kcal, protein_g, carbs_g, fat_g } }');

                // Create detailed error message
                let errorMsg = '分析失敗：伺服器回應格式不正確。\n\n';
                errorMsg += `原始回應類型: ${typeof response}\n`;
                errorMsg += `是否為數組: ${Array.isArray(response)}\n`;

                if (Array.isArray(response)) {
                    errorMsg += `數組長度: ${response.length}\n`;
                    if (response.length > 0) {
                        errorMsg += `第一個元素鍵值: ${Object.keys(response[0] || {}).join(', ')}\n`;
                    }
                } else {
                    errorMsg += `回應鍵值: ${Object.keys(response).join(', ')}\n`;
                }

                errorMsg += '\n請檢查 n8n webhook 設定。';

                showErrorMessage(errorMsg);
            }

            // Reset button state
            analyzeText.style.display = 'inline';
            analyzeLoading.style.display = 'none';
            analyzeBtn.disabled = false;
        }).catch(error => {
            console.error('❌ Webhook request failed:', error);

            // Show error message to user instead of mock data
            showErrorMessage('網絡錯誤：無法連接到分析服務器，請檢查網絡連接並重試。');

            // Reset button state
            analyzeText.style.display = 'inline';
            analyzeLoading.style.display = 'none';
            analyzeBtn.disabled = false;
        });
    }

    async function sendImageToWebhook(file) {
        const webhookUrl = 'https://harryleemedia.app.n8n.cloud/webhook/test';

        console.log('Preparing to send image to webhook:');
        console.log('- File name:', file.name);
        console.log('- File size:', file.size, 'bytes');
        console.log('- File type:', file.type);
        console.log('- Webhook URL:', webhookUrl);

        // Create FormData to send file
        const formData = new FormData();
        formData.append('image', file, file.name);
        formData.append('filename', file.name);
        formData.append('filesize', file.size.toString());
        formData.append('filetype', file.type);
        formData.append('timestamp', new Date().toISOString());

        // Log FormData contents
        console.log('FormData contents:');
        for (let [key, value] of formData.entries()) {
            if (value instanceof File) {
                console.log(`- ${key}: File(${value.name}, ${value.size} bytes, ${value.type})`);
            } else {
                console.log(`- ${key}: ${value}`);
            }
        }

        try {
            console.log('Sending request to webhook...');

            const response = await fetch(webhookUrl, {
                method: 'POST',
                body: formData,
                // Don't set Content-Type header for FormData
            });

            console.log('Webhook response status:', response.status);
            console.log('Webhook response headers:', Object.fromEntries(response.headers.entries()));

            if (!response.ok) {
                const errorText = await response.text();
                console.error('Webhook error response:', errorText);
                throw new Error(`HTTP error! status: ${response.status}, message: ${errorText}`);
            }

            const result = await response.json();
            console.log('Webhook successful response:', result);
            return result;
        } catch (error) {
            console.error('Webhook request failed:', error);

            // Test if it's a CORS issue
            if (error.message.includes('CORS') || error.message.includes('fetch')) {
                console.error('Possible CORS issue detected. Check webhook CORS settings.');
            }

            // Try alternative method with base64 if FormData fails
            console.log('FormData method failed, trying base64 method...');
            try {
                return await sendImageToWebhookBase64(file);
            } catch (base64Error) {
                console.error('❌ Both FormData and Base64 methods failed');
                throw new Error(`All upload methods failed. FormData: ${error.message}, Base64: ${base64Error.message}`);
            }
        }
    }

    async function sendImageToWebhookBase64(file) {
        const webhookUrl = 'https://harryleemedia.app.n8n.cloud/webhook/test';

        console.log('Converting image to base64...');

        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async function(e) {
                const base64Data = e.target.result;
                const base64String = base64Data.split(',')[1]; // Remove data:image/...;base64, prefix

                console.log('Base64 conversion complete, length:', base64String.length);

                const payload = {
                    image_base64: base64String,
                    filename: file.name,
                    filesize: file.size,
                    filetype: file.type,
                    timestamp: new Date().toISOString(),
                    method: 'base64'
                };

                console.log('Sending base64 payload to webhook...');

                try {
                    const response = await fetch(webhookUrl, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(payload)
                    });

                    console.log('Base64 webhook response status:', response.status);

                    if (!response.ok) {
                        const errorText = await response.text();
                        console.error('Base64 webhook error:', errorText);
                        throw new Error(`HTTP error! status: ${response.status}`);
                    }

                    const result = await response.json();
                    console.log('Base64 webhook success:', result);
                    resolve(result);
                } catch (error) {
                    console.error('Base64 webhook failed:', error);
                    reject(error);
                }
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    // Mock data function removed - only using n8n webhook data now

    function displayResults(data, additionalInfo = null) {
        // Hide error message if visible
        const errorDiv = document.getElementById('errorMessage');
        if (errorDiv) {
            errorDiv.style.display = 'none';
        }

        // Update nutrition values with animation
        animateValue(caloriesEl, 0, data.calories, 1000);
        animateValue(proteinEl, 0, data.protein, 1200);
        animateValue(carbsEl, 0, data.carbs, 1400);
        animateValue(fatEl, 0, data.fat, 1600);

        // Show results panel
        resultsPanel.style.display = 'block';
        setTimeout(() => {
            resultsPanel.classList.add('show');
        }, 100);

        // Update total calories
        setTimeout(() => {
            totalCaloriesEl.textContent = `${data.calories} kcal`;
        }, 1800);

        // Display mealSummary data on page
        const mealSummarySection = document.getElementById('mealSummarySection');
        const mealQuality = document.getElementById('mealQuality');
        const mealTip = document.getElementById('mealTip');

        if (additionalInfo && additionalInfo.mealSummary) {
            const summary = additionalInfo.mealSummary;

            // Show meal quality
            if (summary.quality) {
                mealQuality.textContent = summary.quality;
                mealQuality.style.display = 'block';
            }

            // Show meal tip
            if (summary.overallTip) {
                mealTip.textContent = summary.overallTip;
                mealTip.style.display = 'block';
            }

            // Show the entire meal summary section
            if (summary.quality || summary.overallTip) {
                setTimeout(() => {
                    mealSummarySection.style.display = 'block';
                }, 2000); // Show after nutrition animation completes
            }
        }

        // Log detailed information for debugging
        if (additionalInfo) {
            if (additionalInfo.items && additionalInfo.items.length > 0) {
                console.log('🍽️ 識別的食物:');
                additionalInfo.items.forEach((item, index) => {
                    console.log(`${index + 1}. ${item.name} (${item.portion_g}g)`);
                    console.log(`   - ${item.calories_kcal} kcal, 蛋白質 ${item.protein_g}g, 碳水 ${item.carbs_g}g, 脂肪 ${item.fat_g}g`);
                    if (item.tip) console.log(`   - 建議: ${item.tip}`);
                });
            }
            if (additionalInfo.mealSummary) {
                console.log('📊 餐點評估:', additionalInfo.mealSummary.quality);
                console.log('💡 整體建議:', additionalInfo.mealSummary.overallTip);
            }
        }
    }

    function animateValue(element, start, end, duration) {
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Easing function for smooth animation
            const easeOut = 1 - Math.pow(1 - progress, 3);
            const current = Math.round(start + (end - start) * easeOut);

            element.textContent = current;

            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);
    }

    // Add smooth animations for feature cards
    const featureCards = document.querySelectorAll('.feature-card');
    const observerOptions = {
        threshold: 0.2,
        rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver(function(entries) {
        entries.forEach((entry, index) => {
            if (entry.isIntersecting) {
                setTimeout(() => {
                    entry.target.classList.add('fade-in');
                }, index * 200);
            }
        });
    }, observerOptions);

    featureCards.forEach(card => {
        observer.observe(card);
    });

    // Debug function - add a test button in console
    window.testWebhook = async function() {
        console.log('Testing webhook connection...');

        try {
            const response = await fetch('https://harryleemedia.app.n8n.cloud/webhook/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    test: true,
                    message: 'Test connection from nutrition app',
                    timestamp: new Date().toISOString()
                })
            });

            console.log('Test response status:', response.status);
            console.log('Test response headers:', Object.fromEntries(response.headers.entries()));

            if (response.ok) {
                const result = await response.json();
                console.log('✅ Webhook test successful:', result);
            } else {
                const errorText = await response.text();
                console.log('❌ Webhook test failed:', errorText);
            }
        } catch (error) {
            console.error('❌ Webhook test error:', error);
        }
    };

    // Error message display function
    function showErrorMessage(message) {
        // Hide results panel if visible
        resultsPanel.style.display = 'none';
        resultsPanel.classList.remove('show');

        // Create or update error message
        let errorDiv = document.getElementById('errorMessage');
        if (!errorDiv) {
            errorDiv = document.createElement('div');
            errorDiv.id = 'errorMessage';
            errorDiv.className = 'error-message';
            resultsPanel.parentNode.insertBefore(errorDiv, resultsPanel);
        }

        errorDiv.innerHTML = `
            <div class="error-content">
                <div class="error-icon">⚠️</div>
                <div class="error-text">${message.replace(/\n/g, '<br>')}</div>
                <button class="retry-button" onclick="location.reload()">重新整理頁面</button>
            </div>
        `;
        errorDiv.style.display = 'block';

        // Add error styles if not already added
        if (!document.getElementById('errorStyles')) {
            const style = document.createElement('style');
            style.id = 'errorStyles';
            style.textContent = `
                .error-message {
                    background: rgba(255, 255, 255, 0.95);
                    backdrop-filter: blur(15px);
                    border: 1px solid rgba(239, 68, 68, 0.3);
                    border-radius: 16px;
                    padding: 32px;
                    margin-bottom: 24px;
                    text-align: center;
                    box-shadow: 0 12px 40px rgba(239, 68, 68, 0.15);
                }
                .error-content {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 16px;
                }
                .error-icon {
                    font-size: 48px;
                }
                .error-text {
                    color: #dc2626;
                    font-weight: 600;
                    font-size: 1.1rem;
                }
                .retry-button {
                    background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
                    color: white;
                    border: none;
                    border-radius: 8px;
                    padding: 12px 24px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: transform 0.2s ease;
                }
                .retry-button:hover {
                    transform: translateY(-1px);
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Test with your exact n8n response format
    window.testWithN8nFormat = function() {
        console.log('Testing with exact n8n response format...');

        const n8nResponse = {
            "items": [
                {
                    "name": "起司漢堡",
                    "portion_g": 220,
                    "calories_kcal": 540,
                    "protein_g": 28,
                    "carbs_g": 38,
                    "fat_g": 30,
                    "method": "烤",
                    "dietFit": ["非素食", "非純素食"],
                    "note": "高蛋白，但脂肪也高。",
                    "tip": "使用瘦肉或不加起司以減少卡路里。"
                },
                {
                    "name": "配菜沙拉",
                    "portion_g": 90,
                    "calories_kcal": 70,
                    "protein_g": 2,
                    "carbs_g": 8,
                    "fat_g": 3,
                    "method": "raw",
                    "dietFit": ["vegetarian", "vegan"],
                    "note": "清淡且營養豐富。",
                    "tip": "少用醬料以保持低卡路里。"
                }
            ],
            "totals": {
                "calories_kcal": 610,
                "protein_g": 30,
                "carbs_g": 46,
                "fat_g": 33
            },
            "mealSummary": {
                "quality": "高蛋白高脂肪餐",
                "overallTip": "搭配水而不是蘇打水來平衡卡路里。"
            }
        };

        console.log('Simulating n8n response:', n8nResponse);

        // Test the parsing logic directly
        if (n8nResponse.totals) {
            const nutritionData = {
                calories: Math.round(n8nResponse.totals.calories_kcal),
                protein: Math.round(n8nResponse.totals.protein_g),
                carbs: Math.round(n8nResponse.totals.carbs_g),
                fat: Math.round(n8nResponse.totals.fat_g)
            };

            console.log('✅ Successfully parsed n8n data:', nutritionData);

            displayResults(nutritionData, {
                items: n8nResponse.items,
                mealSummary: n8nResponse.mealSummary
            });
        } else {
            console.error('❌ Failed to parse n8n format');
        }
    };

    // Additional debug function for testing with sample data
    window.testWebhookWithSampleData = async function() {
        console.log('Testing webhook with sample JSON data...');

        const sampleData = {
            items: [
                {
                    name: "測試食物",
                    portion_g: 200,
                    calories_kcal: 300,
                    protein_g: 15,
                    carbs_g: 30,
                    fat_g: 10
                }
            ],
            totals: {
                calories_kcal: 300,
                protein_g: 15,
                carbs_g: 30,
                fat_g: 10
            },
            mealSummary: {
                quality: "測試餐點",
                overallTip: "這是測試建議"
            }
        };

        try {
            const response = await fetch('https://harryleemedia.app.n8n.cloud/webhook/test', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(sampleData)
            });

            console.log('Sample data test response status:', response.status);

            if (response.ok) {
                const result = await response.json();
                console.log('✅ Sample data test successful:', result);

                // Test the parsing logic
                console.log('Testing response parsing...');
                if (result.totals) {
                    console.log('✅ Found totals in response');
                    displayResults({
                        calories: result.totals.calories_kcal,
                        protein: result.totals.protein_g,
                        carbs: result.totals.carbs_g,
                        fat: result.totals.fat_g
                    }, {
                        items: result.items,
                        mealSummary: result.mealSummary
                    });
                } else {
                    console.log('❌ No totals found in response');
                }
            } else {
                const errorText = await response.text();
                console.log('❌ Sample data test failed:', errorText);
            }
        } catch (error) {
            console.error('❌ Sample data test error:', error);
        }
    };

    // Test function for the specific error scenario
    window.testOutputKeyScenario = function() {
        console.log('Testing the "output" key scenario from user screenshot...');

        // Simulate the exact response format that caused the error
        const problemResponse = {
            "output": {
                "items": [
                    {
                        "name": "測試食物",
                        "portion_g": 200,
                        "calories_kcal": 300,
                        "protein_g": 15,
                        "carbs_g": 30,
                        "fat_g": 10
                    }
                ],
                "totals": {
                    "calories_kcal": 300,
                    "protein_g": 15,
                    "carbs_g": 30,
                    "fat_g": 10
                },
                "mealSummary": {
                    "quality": "測試餐點",
                    "overallTip": "這是測試建議"
                }
            }
        };

        console.log('Simulating problematic response:', problemResponse);

        // Test the exact parsing logic from the main function
        let actualResponse = problemResponse;

        // Check if response is an array
        if (Array.isArray(actualResponse)) {
            console.log('📄 Response is an array, using first element');
            if (actualResponse.length > 0) {
                actualResponse = actualResponse[0];
            }
        }

        // Check if response has "output" key
        if (actualResponse && actualResponse.output) {
            console.log('📄 Found "output" key in response');
            console.log('📄 Output type:', typeof actualResponse.output);
            console.log('📄 Output is array:', Array.isArray(actualResponse.output));
            console.log('📄 Output keys:', Object.keys(actualResponse.output || {}));

            actualResponse = actualResponse.output;

            // If output is still an array, get the first element
            if (Array.isArray(actualResponse) && actualResponse.length > 0) {
                console.log('📄 Output is array, using first element');
                console.log('📄 First element keys:', Object.keys(actualResponse[0] || {}));
                actualResponse = actualResponse[0];
            }
        }

        console.log('Final processed response:', actualResponse);
        console.log('Has totals:', !!actualResponse.totals);

        if (actualResponse.totals) {
            const nutritionData = {
                calories: Math.round(actualResponse.totals.calories_kcal),
                protein: Math.round(actualResponse.totals.protein_g),
                carbs: Math.round(actualResponse.totals.carbs_g),
                fat: Math.round(actualResponse.totals.fat_g)
            };

            console.log('✅ Successfully parsed output key scenario:', nutritionData);

            displayResults(nutritionData, {
                items: actualResponse.items,
                mealSummary: actualResponse.mealSummary
            });
        } else {
            console.log('❌ Still failed to parse output key scenario');
        }
    };

    console.log('🔧 Debug functions available:');
    console.log('  - Call testWebhook() to test basic webhook connection');
    console.log('  - Call testWebhookWithSampleData() to test with sample nutrition data');
    console.log('  - Call testWithN8nFormat() to test UI with exact n8n format (no network call)');
    console.log('  - Call testOutputKeyScenario() to test the exact "output" key error scenario');
});