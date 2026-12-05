/**
 * Emergency Text Truncation Fix - JavaScript
 * This script forcefully removes text truncation after page load
 */

(function() {
    'use strict';
    
    console.log('🔧 Applying text truncation fix...');
    
    function fixTextTruncation() {
        // Get ALL elements that might have text
        const allElements = document.querySelectorAll('*');
        
        let fixedCount = 0;
        
        allElements.forEach(element => {
            const style = window.getComputedStyle(element);
            
            // Check if element has text truncation
            if (style.textOverflow === 'ellipsis' || 
                style.whiteSpace === 'nowrap' ||
                style.overflow === 'hidden') {
                
                // Force text wrapping
                element.style.whiteSpace = 'normal';
                element.style.wordWrap = 'break-word';
                element.style.overflowWrap = 'break-word';
                element.style.overflow = 'visible';
                element.style.textOverflow = 'clip';
                element.style.maxWidth = 'none';
                
                fixedCount++;
            }
        });
        
        console.log(`✅ Fixed ${fixedCount} elements with text truncation`);
    }
    
    // Fix immediately on load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fixTextTruncation);
    } else {
        fixTextTruncation();
    }
    
    // Fix again after UI5 components load (delayed)
    setTimeout(fixTextTruncation, 1000);
    setTimeout(fixTextTruncation, 2000);
    setTimeout(fixTextTruncation, 3000);
    
    // Fix on any DOM changes
    const observer = new MutationObserver(function(mutations) {
        // Throttle the fix to avoid performance issues
        clearTimeout(window.textFixTimeout);
        window.textFixTimeout = setTimeout(fixTextTruncation, 500);
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    
    console.log('✅ Text truncation fix is active and monitoring DOM changes');
    
    // Expose global function for manual fix
    window.fixAllTextTruncation = fixTextTruncation;
    console.log('💡 You can manually run: fixAllTextTruncation() in console');
})();
