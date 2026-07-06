# Gemini Chat Exporter

A Chrome extension that allows you to export your Google Gemini chat conversations to JSON format for backup, analysis, or migration purposes.

## Features

- **Export Full Chat History**: Automatically scrolls to load complete conversation before export
- **Export All Chats**: Export current conversation plus sidebar chat history  
- **Auto-Scroll Loading**: Handles lazy-loaded content by progressive scrolling
- **JSON Format**: Clean, structured data that's easy to process
- **Preserves Formatting**: Maintains code blocks and text structure
- **Privacy-First**: All processing happens locally in your browser
- **Progress Feedback**: Real-time updates during long conversation loading
- **Error Handling**: Comprehensive feedback on success/failure

## Installation

### Method 1: Download and Install

1. **Download the extension:**
   - Clone this repository or download as ZIP
   - Extract to a folder (e.g., `gemini-chat-exporter`)

2. **Load in Chrome:**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in top right corner)
   - Click "Load unpacked"
   - Select the `gemini-chat-exporter` folder

3. **Pin the extension:**
   - Click the puzzle piece icon in Chrome toolbar
   - Find "Gemini Chat Exporter" and click the pin icon

## Usage

1. **Navigate to Gemini:**
   - Go to [gemini.google.com](https://gemini.google.com)
   - Open a chat conversation

2. **Export your chats:**
   - Click the Gemini Chat Exporter icon in your toolbar
   - Choose your export option:
     - **Export Full Chat History**: Automatically loads complete conversation via scrolling
     - **Export All Chats**: Downloads current chat + sidebar history
   - **Note**: Full history export may take 30-60 seconds for long conversations

3. **Access your data:**
   - Files download as JSON format
   - Filename includes the current date
   - Open with any text editor or JSON viewer

## Export Format

The exported JSON includes:

```json
{
  "export_info": {
    "timestamp": "2024-01-20T10:30:00.000Z",
    "source": "Gemini Chat Exporter v1.0.2",
    "total_chats": 1,
    "total_messages": 10
  },  "chats": [
    {
      "id": "current-chat-1234567890",
      "title": "Chat about JavaScript",
      "timestamp": "2024-01-20T10:30:00.000Z",
      "url": "https://gemini.google.com/chat/...",
      "messageCount": 10,
      "messages": [
        {
          "role": "user",
          "content": "How do I create a Chrome extension?",
          "timestamp": "2024-01-20T10:30:00.000Z",
          "word_count": 7
        },
        {
          "role": "assistant", 
          "content": "To create a Chrome extension...",
          "timestamp": "2024-01-20T10:30:00.000Z",
          "word_count": 150
        }
      ]
    }
  ]
}
```

## File Structure

```
gemini-chat-exporter/
├── manifest.json          # Extension configuration
├── popup.html            # Extension popup interface
├── popup.js              # Popup functionality
├── content.js            # Main extraction logic
├── README.md             # This file
├── LICENSE               # MIT License
└── .gitignore           # Git ignore rules
```

## Technical Details

- **Manifest Version**: 3 (latest Chrome extension standard)
- **Permissions**: `activeTab`, `storage`
- **Host Permissions**: `https://gemini.google.com/*`
- **Content Script**: Runs on Gemini pages to extract chat data
- **Popup Interface**: Provides user controls and status feedback

## Browser Compatibility

- ✅ Google Chrome (Recommended)
- ✅ Microsoft Edge (Chromium-based)
- ✅ Brave Browser
- ✅ Other Chromium-based browsers
- ❌ Firefox (uses different extension format)
- ❌ Safari (uses different extension format)

## Privacy & Security

- **Local Processing**: All chat extraction happens in your browser
- **No Data Collection**: Extension doesn't send data to external servers- **No Analytics**: No tracking or usage statistics collected
- **Open Source**: Full source code available for review

## Troubleshooting

### Extension Not Working?
1. Ensure you're on `gemini.google.com`
2. Refresh the page after installing the extension
3. Check Chrome DevTools Console (F12) for errors

### No Messages Found?
1. Scroll through the chat to load all messages
2. Try refreshing the page and reopening the chat
3. Google may have updated their interface - please file an issue

### File Download Issues?
1. Check Chrome's download settings
2. Ensure pop-ups are allowed for the extension
3. Try right-clicking and "Save As" if auto-download fails

### Export Errors?
1. Wait for the page to fully load before exporting
2. Try exporting current chat first, then all chats
3. Large chat histories may take longer to process

## Contributing

We welcome contributions! Please see our [Contributing Guidelines](CONTRIBUTING.md) for details.

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This extension is not affiliated with Google or the Gemini AI service. It's an independent tool created to help users export their own chat data.

## Changelog

### v1.5.2
- **Fixed "Choose an account" Issue**
  - Use sidebar element click() instead of full URL navigation
  - Preserve login session by staying in same page context
  - Use relative URLs `/app/{chatId}` instead of absolute URLs
- **Unified Chat IDs**
  - All chat IDs now come from real Gemini URLs (no sidebar-chat-X fallback)
  - File names: `gemini-export-{filename}-{date}.md/json`
- **Improved Scrolling**
  - 5 rounds of PageUp/Home keyboard events for history loading
  - Each round: 10 scroll attempts with 1500ms wait
- **Git Version Control**
  - Added git repository with version tags
  - User configured as: robin / robin@local

### v1.5.1
- **Unified Chat IDs**
  - Removed sidebar-chat-${index} fallback
  - Only accept valid Gemini URLs with /app/xxx or /chat/xxx

### v1.5.0
- **URL Navigation Instead of Click**
  - Use window.location.href to navigate (avoid pin/unpin popup)
  - Longer wait times for page load (3s + 1.5s + 1.5s)
- **Keyboard Scrolling Events**
  - Added Home, PageUp, End keyboard events
  - 5 rounds × 10 attempts of up-scrolling
  - Final sweep from top to bottom

### v1.4.6
- **Sidebar Scroll Optimization**
  - Scroll sidebar DOWN first to load all chats (30 attempts)
  - Then scroll back to top
- **Chat Content Container Detection**
  - Added sidebar exclusion logic
  - Only scroll chat content area, NOT sidebar

### v1.4.5
- **Fixed Download Issue**
  - Use Chrome Downloads API instead of a.click()
  - Added fallbackDownload() with MouseEvent dispatch
- **Changed Folder Separator**
  - File names: `gemini-export-{filename}-{date}` (use `-` not `/`)

### v1.4.4
- **Fixed Conversation Order**
  - Messages collected in DOM order with `order_X_role` keys
  - Added similarity check to dedupe consecutive duplicates
  - Proper user→assistant→user→assistant sequence

### v1.4.3
- **Fixed Code Duplication**
  - Removed duplicate isScrollable() and message listener code
  - Content script loads immediately without waiting

### v1.4.2
- **Added Markdown Export Format**
  - New format selector dropdown (Markdown default, JSON option)
  - Clean markdown formatting with headers, separators
  - Batch export supports both formats
- **Fixed Export Folder**
  - All files now save to `gemini-export/` subfolder
- **Improved Scrolling Logic**
  - Real smooth scrolling with easing animation
  - Phase-based: scroll to bottom → scroll to top → quick middle check
  - Reduced max iterations (50) to prevent infinite loops
  - Better early termination with streak counter (6 consecutive no-new-messages)

### v1.4.1
- **Fixed "Could not establish connection" Error**
  - Added `scripting` permission for dynamic content script injection
  - Content script now responds to `ping` to verify it's loaded
  - Popup automatically injects content script if not present
  - Changed `run_at` to `document_idle` for better loading timing
- **Improved Batch Export**
  - Better error handling and retry logic
  - Progress updates with chat titles
  - Storage state management for resume functionality

### v1.4.0
- **Improved Auto-Scroll for Full History**
  - Enhanced scroll detection with multiple container selectors
  - Increased max scroll attempts (100) for longer conversations
  - Better handling of lazy-loaded content
  - Added detection of dynamically scrollable elements
- **Organized Downloads**
  - All exported files now save to `gemini-chat-export/` subfolder
  - Prevents cluttering the Downloads folder
- **Progress Improvements**
  - More frequent progress updates (every 3 attempts)
  - Shows actual message count during loading

### v1.2.0
- **Batch Export Feature**
  - Export all chats from sidebar automatically
  - Progress tracking and pause/resume support
  - Can resume interrupted exports

### v1.1.0
- **Major Feature: Full Chat History Export**
- Auto-scroll functionality to load complete conversations
- Handles lazy-loaded content and infinite scroll
- Progress feedback during long conversation loading
- Updated UI with better user guidance
- Improved error handling for scroll operations

### v1.0.4
- Clean formatting and duplicate removal
- Prevent duplicate user text extraction
- Improved assistant response formatting
- Remove markdown bold markers
- Better text cleanup and formatting

### v1.0.3
- Fixed extraction based on debug analysis
- Proper separation of user queries and model responses
- Correct extraction using USER-QUERY and MODEL-RESPONSE elements

### v1.0.2
- Enhanced DOM selectors for current Gemini interface
- Better message detection with fallback patterns
- Improved content extraction and role detection

### v1.0.1
- Initial release
- Export current chat functionality
- Export all chats functionality
- JSON format with metadata
- Error handling and user feedback

## Support

If you find this extension helpful, please:
- ⭐ Star this repository
- 🐛 Report bugs via GitHub Issues
- 💡 Suggest features via GitHub Issues
- 🤝 Contribute code via Pull Requests

---

**Note**: Google may update the Gemini interface, which could require updates to the extension. We'll do our best to keep it compatible with the latest version.