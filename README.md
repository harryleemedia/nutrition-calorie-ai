# 營養卡路里 AI - Nutrition Calorie AI

A modern web application that analyzes food photos using AI to provide detailed nutritional information.

## Features

- 📸 **Photo Upload**: Take photos or upload images of your meals
- 🤖 **AI Analysis**: Powered by n8n webhook integration for real-time food recognition
- 📊 **Nutrition Display**: Shows calories, protein, carbs, and fat content
- 💡 **Smart Tips**: Provides meal quality assessment and health recommendations
- 📱 **Mobile-First**: Responsive design optimized for mobile devices
- 🎨 **Modern UI**: Clean interface with glassmorphism effects and smooth animations

## How It Works

1. Upload a photo of your meal by clicking the camera area or dragging and dropping
2. Click "分析營養成分" (Analyze Nutrition) to send the image for AI processing
3. View detailed nutrition breakdown and meal recommendations
4. Get personalized tips for healthier eating

## Technology Stack

- **Frontend**: HTML5, CSS3, JavaScript (Vanilla)
- **Styling**: Modern CSS with gradients, backdrop-filter effects, and animations
- **Backend**: n8n webhook integration for AI food analysis
- **Image Processing**: FormData and Base64 upload methods with fallback support

## Files

- `index.html` - Main application structure
- `styles.css` - Modern styling with green theme and responsive design
- `script.js` - Application logic, webhook integration, and UI interactions

## Setup

1. Clone this repository
2. Open `index.html` in a web browser
3. Ensure the n8n webhook endpoint is configured and running
4. Start uploading food photos for analysis!

## API Integration

The application connects to a n8n webhook at `https://harryleemedia.app.n8n.cloud/webhook/test` which processes food images and returns structured nutrition data.

Expected response format:
```json
{
  "items": [...],
  "totals": {
    "calories_kcal": 500,
    "protein_g": 25,
    "carbs_g": 60,
    "fat_g": 15
  },
  "mealSummary": {
    "quality": "健康餐點",
    "overallTip": "建議搭配更多蔬菜"
  }
}
```

## Development

For debugging and testing, open the browser console and use these functions:
- `testWebhook()` - Test basic webhook connection
- `testWithN8nFormat()` - Test UI with sample data
- `testOutputKeyScenario()` - Test specific response formats

---

Built with ❤️ for healthy eating and nutrition awareness.