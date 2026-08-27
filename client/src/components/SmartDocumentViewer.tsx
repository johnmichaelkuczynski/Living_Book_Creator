import { useMemo, memo } from 'react';
import DocumentViewer from './DocumentViewer';
import VirtualizedDocumentViewer from './VirtualizedDocumentViewer';

interface SmartDocumentViewerProps {
  content: string;
  onTextSelection?: (selectedText: string) => void;
  className?: string;
}

function SmartDocumentViewer({ 
  content, 
  onTextSelection, 
  className = '' 
}: SmartDocumentViewerProps) {
  
  // Determine if we need virtualization based on content size
  const shouldVirtualize = useMemo(() => {
    if (!content) return false;
    
    // Character size is a cheap proxy and avoids allocating millions of word strings.
    const isLargeBySize = content.length > 50000;
    
    // Reduced console logging to prevent spam during re-renders
    // console.log(`📊 SMART DOCUMENT VIEWER - Word count: ${wordCount}, Size: ${content.length} chars, Virtualizing: ${isLargeByWords || isLargeBySize}`);
    
    return isLargeBySize;
  }, [content]);

  // Use virtualized viewer for large documents, regular viewer for small ones
  if (shouldVirtualize) {
    return (
      <VirtualizedDocumentViewer
        content={content}
        onTextSelection={onTextSelection}
        className={className}
      />
    );
  }

  return (
    <DocumentViewer
      content={content}
      onTextSelection={onTextSelection}
    />
  );
}

// Memoized version to prevent unnecessary re-renders from chat state changes
export default memo(SmartDocumentViewer, (prevProps, nextProps) => {
  // Only re-render if content changes, ignore callback changes for text selection
  const contentEqual = prevProps.content === nextProps.content;
  const classNameEqual = prevProps.className === nextProps.className;
  
  // Debug logging for re-render tracking
  if (!contentEqual || !classNameEqual) {
    console.log('🔄 SmartDocumentViewer re-rendering due to props change:', {
      contentChanged: !contentEqual,
      classNameChanged: !classNameEqual
    });
  }
  
  return contentEqual && classNameEqual;
});