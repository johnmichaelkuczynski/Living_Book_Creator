import { useState, useEffect, useRef } from 'react';
import { X, Eye, FileText, Download, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import mermaid from 'mermaid';

interface CognitiveMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  content: string;
  isLoading: boolean;
  selectedText: string;
}

interface ParsedSection {
  title: string;
  textStructure: string;
  mermaidCode: string;
}

export default function CognitiveMapModal({ isOpen, onClose, content, isLoading, selectedText }: CognitiveMapModalProps) {
  const [viewMode, setViewMode] = useState<'visual' | 'text'>('visual');
  const [sections, setSections] = useState<ParsedSection[]>([]);
  const [activeTab, setActiveTab] = useState('0');
  const [copied, setCopied] = useState(false);
  const mermaidRefs = useRef<(HTMLDivElement | null)[]>([]);

  const handleCopy = async () => {
    const textToCopy = content;
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Initialize Mermaid
  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'default',
      themeVariables: {
        primaryColor: '#f3f4f6',
        primaryTextColor: '#1f2937',
        primaryBorderColor: '#6b7280',
        lineColor: '#6b7280',
        secondaryColor: '#e5e7eb',
        tertiaryColor: '#f9fafb'
      },
      flowchart: {
        useMaxWidth: true,
        htmlLabels: true,
        curve: 'basis',
        padding: 20
      },
      fontFamily: 'Inter, system-ui, sans-serif'
    });
  }, []);

  // Parse content into sections when it changes
  useEffect(() => {
    if (!content) return;

    try {
      // Check if this is a two-document analysis (has two-doc section dividers)
      const isTwoDocumentAnalysis = content.includes('════════════════') || 
                                    content.includes('MIND MAP 1:') ||
                                    content.includes('DOCUMENT A MIND MAP');

      // Check if this is a multi-section single-document analysis
      const isMultiSectionSingleDoc = content.includes('--- SECTION') && !isTwoDocumentAnalysis;

      if (isTwoDocumentAnalysis) {
        // Parse three sections for two-document mode
        const parsedSections = parseTwoDocumentContent(content);
        setSections(parsedSections);
        setActiveTab('0');
      } else if (isMultiSectionSingleDoc) {
        // Parse multi-section single document
        const parsedSections = parseMultiSectionContent(content);
        setSections(parsedSections);
        setActiveTab('0');
      } else {
        // Single document, single section mode
        const singleSection = parseSingleContent(content);
        setSections([singleSection]);
        setActiveTab('0');
      }
    } catch (error) {
      console.error('Error parsing cognitive map content:', error);
      setSections([{
        title: 'Cognitive Map',
        textStructure: content,
        mermaidCode: generateFallbackMermaid(content)
      }]);
    }
  }, [content]);

  // Parse multi-section single-document content
  const parseMultiSectionContent = (text: string): ParsedSection[] => {
    const sectionPattern = /--- SECTION \d+:\s*([^-]+)\s*---/gi;
    
    // Find all section markers and their positions
    const markers: { title: string; index: number; length: number }[] = [];
    let match;
    while ((match = sectionPattern.exec(text)) !== null) {
      markers.push({
        title: match[1].trim(),
        index: match.index,
        length: match[0].length
      });
    }
    
    if (markers.length === 0) {
      return [parseSingleContent(text)];
    }

    const parsedSections: ParsedSection[] = [];
    
    for (let i = 0; i < markers.length; i++) {
      const marker = markers[i];
      const startIndex = marker.index + marker.length;
      const endIndex = markers[i + 1]?.index || text.length;
      const sectionContent = text.slice(startIndex, endIndex).trim();
      
      parsedSections.push({
        title: marker.title,
        ...extractStructureAndMermaid(sectionContent)
      });
    }
    
    return parsedSections;
  };

  // Parse two-document content into three sections
  const parseTwoDocumentContent = (text: string): ParsedSection[] => {
    const sections: ParsedSection[] = [];
    
    // Split by the divider pattern
    const dividerPattern = /════+\s*(?:MIND MAP \d+:|.*?MIND MAP.*?)\s*([^\n═]+)?[═\n]*/gi;
    const parts = text.split(dividerPattern).filter(p => p && p.trim());
    
    // Alternative: split by clearly marked sections
    let section1 = '';
    let section2 = '';
    let section3 = '';
    
    // Try to extract sections based on markers
    const docAMatch = text.match(/(?:MIND MAP 1:|DOCUMENT A MIND MAP[═\s]*)([\s\S]*?)(?=════.*?MIND MAP 2:|════.*?DOCUMENT B|$)/i);
    const docBMatch = text.match(/(?:MIND MAP 2:|DOCUMENT B MIND MAP[═\s]*)([\s\S]*?)(?=════.*?MIND MAP 3:|════.*?WHAT WE LEARN|════.*?META-MAP|$)/i);
    const metaMatch = text.match(/(?:MIND MAP 3:|WHAT WE LEARN|META-MAP)[^\n]*\n([\s\S]*?)$/i);
    
    if (docAMatch) {
      section1 = docAMatch[1].trim();
    }
    if (docBMatch) {
      section2 = docBMatch[1].trim();
    }
    if (metaMatch) {
      section3 = metaMatch[1].trim();
    }
    
    // Extract title from section headers
    const titleAMatch = text.match(/MIND MAP 1:\s*([^\n═]+)/i);
    const titleBMatch = text.match(/MIND MAP 2:\s*([^\n═]+)/i);
    
    const titleA = titleAMatch ? titleAMatch[1].trim() : 'Document A';
    const titleB = titleBMatch ? titleBMatch[1].trim() : 'Document B';
    
    // Parse each section for text structure and mermaid
    sections.push({
      title: titleA,
      ...extractStructureAndMermaid(section1)
    });
    
    sections.push({
      title: titleB,
      ...extractStructureAndMermaid(section2)
    });
    
    sections.push({
      title: 'Similarities & Differences',
      ...extractStructureAndMermaid(section3)
    });
    
    return sections;
  };

  // Parse single document content
  const parseSingleContent = (text: string): ParsedSection => {
    return {
      title: 'Cognitive Map',
      ...extractStructureAndMermaid(text)
    };
  };

  // Extract text structure and mermaid code from a section
  const extractStructureAndMermaid = (text: string): { textStructure: string; mermaidCode: string } => {
    // Remove section markers if present
    let cleanText = text.replace(/--- SECTION \d+:.*?---/gi, '').trim();
    
    const textMatch = cleanText.match(/LOGICAL STRUCTURE[:\s]*([\s\S]*?)(?:MERMAID DIAGRAM|mindmap|graph\s+(?:TD|LR|TB|BT)|$)/i);
    const mermaidMatch = cleanText.match(/MERMAID DIAGRAM[:\s]*([\s\S]*?)$/i) || 
                         cleanText.match(/(mindmap[\s\S]*?)$/i) ||
                         cleanText.match(/(graph\s+(?:TD|LR|TB|BT)[\s\S]*?)$/i);

    let mermaidCode = '';
    let textStructure = cleanText;

    if (textMatch) {
      textStructure = textMatch[1].trim();
    }

    if (mermaidMatch) {
      mermaidCode = mermaidMatch[1] || mermaidMatch[0];
      mermaidCode = mermaidCode
        .replace(/```mermaid\n?|\n?```/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/#{1,6}\s?/g, '')
        .replace(/--- SECTION.*?---/gi, '')
        .trim();
    }

    // Check if we have valid mindmap or graph syntax
    if (!mermaidCode || (!mermaidCode.includes('mindmap') && !mermaidCode.includes('graph'))) {
      mermaidCode = generateFallbackMindmap(textStructure);
    }

    return { textStructure, mermaidCode };
  };

  const generateFallbackMermaid = (text: string): string => {
    return generateFallbackMindmap(text);
  };

  const generateFallbackMindmap = (text: string): string => {
    const lines = text.split('\n').filter(line => 
      line.trim() && 
      !line.includes('LOGICAL STRUCTURE') && 
      !line.includes('MERMAID DIAGRAM') &&
      !line.includes('════') &&
      !line.includes('---')
    );
    
    let mindmapCode = 'mindmap\n  root((Analysis))\n';
    
    const cleanLines = lines.slice(0, 8).map(line => 
      line
        .replace(/^[-•→├└│\s]*/, '')
        .replace(/[^\w\s]/g, '')
        .slice(0, 25)
        .trim()
    ).filter(l => l);
    
    cleanLines.forEach((line, i) => {
      if (i < 4) {
        mindmapCode += `    ${line.replace(/\s+/g, '_')}\n`;
      } else {
        mindmapCode += `      ${line.replace(/\s+/g, '_')}\n`;
      }
    });
    
    return mindmapCode;
  };

  // Render Mermaid diagrams when sections change or view mode changes
  useEffect(() => {
    if (viewMode === 'visual' && sections.length > 0) {
      const tabIndex = parseInt(activeTab);
      const section = sections[tabIndex];
      const ref = mermaidRefs.current[tabIndex];
      
      if (section && ref && section.mermaidCode) {
        renderMermaidDiagram(section.mermaidCode, ref, tabIndex);
      }
    }
  }, [viewMode, sections, activeTab]);

  const renderMermaidDiagram = async (code: string, container: HTMLDivElement, index: number) => {
    try {
      const id = `mermaid-${index}-${Date.now()}`;
      container.innerHTML = '';
      
      let cleanCode = code
        .replace(/```mermaid\n?|\n?```/g, '')
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .trim();
      
      // Check if it's a mindmap or graph - don't add prefix if it's already valid
      const isMindmap = cleanCode.startsWith('mindmap');
      const isGraph = cleanCode.startsWith('graph ');
      
      if (!isMindmap && !isGraph) {
        // Default to mindmap if no valid prefix
        cleanCode = 'mindmap\n  root((Analysis))\n' + cleanCode;
      }
      
      console.log('Rendering Mermaid code for section', index, ':', cleanCode.substring(0, 300));
      
      const { svg } = await mermaid.render(id, cleanCode);
      container.innerHTML = svg;
      
      const svgElement = container.querySelector('svg');
      if (svgElement) {
        svgElement.style.maxWidth = '100%';
        svgElement.style.height = 'auto';
      }
      
    } catch (error) {
      console.error('Mermaid rendering error for section', index, ':', error);
      
      try {
        const section = sections[index];
        const fallbackCode = generateFallbackMindmap(section?.textStructure || 'Analysis');
        console.log('Using fallback mindmap:', fallbackCode.substring(0, 200));
        const { svg } = await mermaid.render(`fallback-${index}-${Date.now()}`, fallbackCode);
        container.innerHTML = svg;
      } catch (fallbackError) {
        console.error('Fallback rendering also failed:', fallbackError);
        container.innerHTML = `
          <div class="p-8 text-center text-gray-500 border border-gray-200 rounded-lg bg-gray-50">
            <div class="text-lg font-medium text-gray-700 mb-2">Diagram Unavailable</div>
            <p class="text-sm">The visual diagram could not be generated.</p>
            <p class="text-sm">Please use the "Text View" to see the logical structure.</p>
          </div>
        `;
      }
    }
  };

  const downloadAsText = () => {
    if (typeof window === 'undefined') return;
    const textContent = `COGNITIVE MAP ANALYSIS\n\nSelected Text:\n${selectedText}\n\n${content}`;
    
    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement('a');
    a.href = url;
    a.download = `cognitive-map-${Date.now()}.txt`;
    window.document.body.appendChild(a);
    a.click();
    window.document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const downloadAsPNG = async () => {
    try {
      const tabIndex = parseInt(activeTab);
      const svgElement = mermaidRefs.current[tabIndex]?.querySelector('svg');
      if (!svgElement) throw new Error('No diagram to export');

      const bbox = (svgElement as SVGSVGElement).getBBox();
      if (!bbox || bbox.width === 0 || bbox.height === 0) throw new Error('Empty diagram');

      const padding = 24;
      const exportWidth = bbox.width + padding * 2;
      const exportHeight = bbox.height + padding * 2;

      const clonedSvg = svgElement.cloneNode(true) as SVGSVGElement;
      clonedSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clonedSvg.setAttribute('viewBox', `${bbox.x - padding} ${bbox.y - padding} ${exportWidth} ${exportHeight}`);
      clonedSvg.setAttribute('width', `${exportWidth}`);
      clonedSvg.setAttribute('height', `${exportHeight}`);
      clonedSvg.style.background = '#ffffff';

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(clonedSvg);
      const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      const scale = window.devicePixelRatio || 2;
      const canvas = document.createElement('canvas');
      canvas.width = exportWidth * scale;
      canvas.height = exportHeight * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Cannot create canvas context');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      img.onload = () => {
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        canvas.toBlob((blob) => {
          if (!blob || typeof window === 'undefined') return;
          const downloadUrl = URL.createObjectURL(blob);
          const a = window.document.createElement('a');
          a.href = downloadUrl;
          a.download = `cognitive-map-${sections[tabIndex]?.title || 'diagram'}-${Date.now()}.png`;
          window.document.body.appendChild(a);
          a.click();
          window.document.body.removeChild(a);
          URL.revokeObjectURL(downloadUrl);
        }, 'image/png');
      };
      img.src = url;
    } catch (error) {
      console.error('PNG download error:', error);
      downloadDiagram();
    }
  };

  const downloadDiagram = () => {
    if (typeof window === 'undefined') return;
    try {
      const tabIndex = parseInt(activeTab);
      const ref = mermaidRefs.current[tabIndex];
      const svgElement = ref?.querySelector('svg');
      if (svgElement) {
        const svgData = new XMLSerializer().serializeToString(svgElement);
        const blob = new Blob([svgData], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const a = window.document.createElement('a');
        a.href = url;
        a.download = `cognitive-map-${sections[tabIndex]?.title || 'diagram'}-${Date.now()}.svg`;
        window.document.body.appendChild(a);
        a.click();
        window.document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error('Diagram download error:', error);
    }
  };

  if (!isOpen) return null;

  const isTwoDocMode = sections.length > 1;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-6xl h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">
              {isTwoDocMode ? 'Two-Document Mind Map Analysis' : 'Cognitive Map'}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              {isTwoDocMode 
                ? 'Three mind maps: one for each document, plus comparative analysis' 
                : 'Structural analysis of selected text'}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              onClick={() => setViewMode(viewMode === 'visual' ? 'text' : 'visual')}
              variant="outline"
              size="sm"
              className="flex items-center space-x-2"
            >
              {viewMode === 'visual' ? <FileText className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{viewMode === 'visual' ? 'Text View' : 'Visual View'}</span>
            </Button>
            
            <div className="flex items-center space-x-1">
              <Button
                onClick={downloadAsPNG}
                variant="outline"
                size="sm"
                className="flex items-center space-x-1"
                disabled={isLoading || viewMode !== 'visual'}
              >
                <Download className="w-4 h-4" />
                <span>PNG</span>
              </Button>
              <Button
                onClick={downloadAsText}
                variant="outline"
                size="sm"
                className="flex items-center space-x-1"
                disabled={isLoading}
              >
                <Download className="w-4 h-4" />
                <span>TXT</span>
              </Button>
              <Button
                onClick={handleCopy}
                variant="outline"
                size="sm"
                className="flex items-center space-x-1"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy'}</span>
              </Button>
              {viewMode === 'visual' && sections.length > 0 && (
                <Button
                  onClick={downloadDiagram}
                  variant="outline"
                  size="sm"
                  className="flex items-center space-x-1"
                >
                  <Download className="w-4 h-4" />
                  <span>SVG</span>
                </Button>
              )}
            </div>
            
            <Button onClick={onClose} variant="ghost" size="sm">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col min-h-0 p-4">
          {isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              <span className="ml-3 text-gray-600">Analyzing structure...</span>
            </div>
          ) : isTwoDocMode ? (
            /* Two-Document Mode: Tabs for each mind map */
            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
              <TabsList className="grid w-full grid-cols-3 mb-4">
                <TabsTrigger value="0" className="text-sm">
                  📄 {sections[0]?.title || 'Document A'}
                </TabsTrigger>
                <TabsTrigger value="1" className="text-sm">
                  📄 {sections[1]?.title || 'Document B'}
                </TabsTrigger>
                <TabsTrigger value="2" className="text-sm bg-green-50 data-[state=active]:bg-green-100">
                  🔀 {sections[2]?.title || 'Comparison'}
                </TabsTrigger>
              </TabsList>
              
              {sections.map((section, index) => (
                <TabsContent key={index} value={String(index)} className="flex-1 mt-0">
                  <div className="h-full border rounded-lg overflow-hidden">
                    <div className="px-4 py-2 bg-gray-50 border-b">
                      <h3 className="font-medium text-gray-900">
                        {viewMode === 'visual' ? `Visual Mind Map: ${section.title}` : `Logical Structure: ${section.title}`}
                      </h3>
                    </div>
                    <ScrollArea className="h-[calc(100%-40px)]">
                      <div className="p-4">
                        {viewMode === 'visual' ? (
                          <div 
                            ref={el => mermaidRefs.current[index] = el}
                            className="w-full overflow-x-auto"
                            style={{ minHeight: '400px' }}
                          />
                        ) : (
                          <pre className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-mono">
                            {section.textStructure}
                          </pre>
                        )}
                      </div>
                    </ScrollArea>
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          ) : (
            /* Single Document Mode: Original layout */
            <div className="flex-1 flex min-h-0">
              {/* Selected Text */}
              <div className="w-1/3 border-r border-gray-200 flex flex-col">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                  <h3 className="font-medium text-gray-900">Selected Passage</h3>
                </div>
                <ScrollArea className="flex-1 p-4">
                  <div className="text-sm text-gray-700 leading-relaxed">
                    {selectedText}
                  </div>
                </ScrollArea>
              </div>

              {/* Cognitive Map */}
              <div className="flex-1 flex flex-col">
                <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                  <h3 className="font-medium text-gray-900">
                    {viewMode === 'visual' ? 'Visual Cognitive Map' : 'Logical Structure'}
                  </h3>
                </div>
                
                <ScrollArea className="flex-1">
                  <div className="p-4">
                    {viewMode === 'visual' ? (
                      <div 
                        ref={el => mermaidRefs.current[0] = el}
                        className="w-full overflow-x-auto"
                        style={{ minHeight: '400px' }}
                      />
                    ) : (
                      <pre className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap font-mono">
                        {sections[0]?.textStructure || content}
                      </pre>
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
