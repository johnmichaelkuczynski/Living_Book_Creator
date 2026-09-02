import fs from 'fs/promises';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

// For PDF processing - use robust fallback system
async function extractTextFromPDF(filePath: string): Promise<string> {
  try {
    console.log('Attempting PDF extraction for:', filePath);
    
    // First try pdf-parse which is more stable in Node.js
    const pdfParse = await import('pdf-parse');
    const buffer = await fs.readFile(filePath);
    
    const data = await pdfParse.default(buffer);
    
    console.log('PDF text extraction successful, length:', data.text.length);
    
    // Process the extracted text into proper HTML paragraphs
    let fullText = data.text;
    
    // Clean up common PDF artifacts
    fullText = fullText
      .replace(/\f/g, '\n\n') // Form feed to paragraph break
      .replace(/\r\n/g, '\n') // Normalize line endings
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n') // Multiple newlines to double
      .replace(/[ \t]+/g, ' ') // Multiple spaces to single
      .trim();
    
    // Split into paragraphs based on double newlines
    const paragraphs = fullText.split(/\n\s*\n/);
    
    const htmlContent = paragraphs
      .filter(para => para.trim().length > 10) // Filter out short fragments
      .map(para => {
        const cleanPara = para.replace(/\s+/g, ' ').trim();
        
        // Detect headings based on length and capitalization patterns
        if (cleanPara.length < 100 && (
          cleanPara === cleanPara.toUpperCase() || 
          cleanPara.match(/^[A-Z][^.]*[^.]$/) ||
          cleanPara.split(' ').length < 12
        )) {
          return `<h2 style="font-size: 1.4em; font-weight: bold; margin: 2em 0 1em 0; text-align: left;">${cleanPara}</h2>`;
        }
        
        // Regular paragraphs with proper formatting
        return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${cleanPara}</p>`;
      })
      .join('');
    
    return htmlContent || `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${fullText}</p>`;
    
  } catch (error) {
    console.error('PDF parsing failed:', error);
    
    // Last resort: return a simple error message wrapped in HTML
    return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6; color: red;">
      <strong>PDF Processing Error:</strong> This PDF file could not be processed. 
      The file may be corrupted, password-protected, or use an unsupported format. 
      Please try uploading a different PDF file or convert it to a Word document or text file.
    </p>`;
  }
}

// For DOCX processing - preserve HTML formatting completely
async function extractTextFromDOCX(filePath: string): Promise<string> {
  try {
    const mammoth = await import('mammoth');
    const buffer = await fs.readFile(filePath);
    
    // Extract HTML to preserve ALL formatting
    const result = await mammoth.convertToHtml({ buffer });
    
    console.log('Raw mammoth output length:', result.value.length);
    console.log('Raw mammoth sample:', result.value.substring(0, 500));
    
    // Extract raw text if mammoth only gives us plain text
    let htmlContent = result.value;
    
    // If mammoth didn't generate proper HTML, create it from the text
    if (!htmlContent.includes('<p>') || htmlContent.replace(/<[^>]*>/g, '').length === htmlContent.length) {
      console.log('Converting plain text to HTML...');
      const plainText = htmlContent.replace(/<[^>]*>/g, '');
      const paragraphs = plainText.split(/\n\s*\n/);
      
      htmlContent = paragraphs
        .filter(para => para.trim().length > 10)
        .map(para => {
          const cleanPara = para.replace(/\s+/g, ' ').trim();
          
          // Detect headings
          if (cleanPara.length < 100 && !cleanPara.endsWith('.')) {
            return `<h2 style="font-size: 1.4em; font-weight: bold; margin: 2em 0 1em 0;">${cleanPara}</h2>`;
          }
          
          return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">${cleanPara}</p>`;
        })
        .join('');
    } else {
      // Clean and enhance existing HTML
      htmlContent = htmlContent
        // Remove invalid characters
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
        // Style paragraphs
        .replace(/<p([^>]*)>/gi, '<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.6;">')
        // Style headings
        .replace(/<h1([^>]*)>/gi, '<h1 style="font-size: 1.6em; font-weight: bold; margin: 2em 0 1em 0;">')
        .replace(/<h2([^>]*)>/gi, '<h2 style="font-size: 1.4em; font-weight: bold; margin: 1.8em 0 0.8em 0;">')
        .replace(/<h3([^>]*)>/gi, '<h3 style="font-size: 1.2em; font-weight: bold; margin: 1.5em 0 0.6em 0;">')
        // Style lists
        .replace(/<ul([^>]*)>/gi, '<ul style="margin: 1em 0; padding-left: 2em;">')
        .replace(/<ol([^>]*)>/gi, '<ol style="margin: 1em 0; padding-left: 2em;">')
        .replace(/<li([^>]*)>/gi, '<li style="margin-bottom: 0.5em;">')
        // Ensure bold/italic are preserved
        .replace(/<strong([^>]*)>/gi, '<strong style="font-weight: bold;">')
        .replace(/<em([^>]*)>/gi, '<em style="font-style: italic;">')
        .replace(/<b([^>]*)>/gi, '<b style="font-weight: bold;">')
        .replace(/<i([^>]*)>/gi, '<i style="font-style: italic;">')
        // Clean up entities
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .trim();
    }
    
    console.log('Final HTML length:', htmlContent.length);
    console.log('Final HTML sample:', htmlContent.substring(0, 500));
    
    return htmlContent;
  } catch (error) {
    console.error('DOCX parsing error:', error);
    throw new Error(`Failed to extract text from DOCX: ${error}`);
  }
}

// Legacy binary DOC files require a different extractor than DOCX archives.
async function extractTextFromDOC(filePath: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync('antiword', [filePath], {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    return stdout
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  } catch (error) {
    throw new Error(`Failed to extract text from DOC: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// For TXT files - PRESERVE ORIGINAL PARAGRAPH STRUCTURE EXACTLY
async function extractTextFromTXT(filePath: string): Promise<string> {
  try {
    const content = await fs.readFile(filePath, 'utf-8');
    
    // CRITICAL: Preserve original paragraph breaks exactly as they appear in source
    // Normalize line endings first
    const normalizedContent = content
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n');
    
    // Split by double line breaks (paragraph separators) - preserve original structure
    const paragraphs = normalizedContent.split(/\n\s*\n/);
    
    const htmlContent = paragraphs
      .filter(para => para.trim().length > 0)
      .map(para => {
        // Preserve single line breaks within paragraphs, just clean up extra spaces
        const cleanPara = para
          .split('\n')
          .map(line => line.trim())
          .filter(line => line.length > 0)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        
        if (cleanPara.length === 0) return '';
        
        // Regular paragraphs with proper formatting - NO artificial restructuring
        return `<p style="margin-bottom: 1.5em; text-indent: 1.5em; text-align: justify; line-height: 1.8; display: block;">${cleanPara}</p>`;
      })
      .filter(html => html.length > 0)
      .join('\n');
    
    return htmlContent;
  } catch (error) {
    throw new Error(`Failed to read text file: ${error}`);
  }
}

export async function extractTextFromDocument(filePath: string, fileType: string): Promise<string> {
  const extension = fileType.toLowerCase();
  
  switch (extension) {
    case 'pdf':
    case 'application/pdf':
      return extractTextFromPDF(filePath);
    
    case 'docx':
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return extractTextFromDOCX(filePath);

    case 'doc':
    case 'application/msword':
      return extractTextFromDOC(filePath);
    
    case 'txt':
    case 'text/plain':
      return extractTextFromTXT(filePath);
    
    default:
      throw new Error(`Unsupported file type: ${extension}`);
  }
}

// Preserve original math notation without modification
export function processMathNotation(text: string): string {
  // Return text as-is to preserve original formatting
  return text;
}
