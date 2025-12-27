import React from 'react';

export default function AAArgumentDiagram() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-8 font-sans">
      {/* Title */}
      <h1 className="text-2xl font-bold text-center mb-8 text-amber-400">
        Why Does Alcoholics Anonymous Work? — Argument Structure
      </h1>

      {/* Main Thesis Box */}
      <div className="max-w-4xl mx-auto">
        <div className="bg-amber-600 rounded-lg p-6 mb-6 shadow-lg border-2 border-amber-400">
          <h2 className="text-lg font-bold mb-3 text-slate-900">MAIN THESIS</h2>
          <p className="text-slate-900 font-medium text-lg">
            AA works because "surrendering to a higher power" is <span className="underline">projective surrender to one's own superego</span>. 
            The alcoholic must externalize his conscience because years of rationalization have corrupted his capacity for internal moral guidance.
          </p>
        </div>

        {/* Connector */}
        <div className="flex justify-center mb-4">
          <div className="w-1 h-8 bg-amber-500"></div>
        </div>

        {/* Sub-theses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-slate-700 rounded-lg p-4 border-l-4 border-amber-500">
            <h3 className="font-bold text-amber-400 mb-2">SUB-THESIS A</h3>
            <p className="text-sm">Surrendering to the higher power realigns conduct with values → internal unity → strength of will</p>
          </div>
          <div className="bg-slate-700 rounded-lg p-4 border-l-4 border-amber-500">
            <h3 className="font-bold text-amber-400 mb-2">SUB-THESIS B</h3>
            <p className="text-sm">The "leap of faith" is not really a leap of faith—the alcoholic is surrendering to part of himself he unconsciously knows</p>
          </div>
        </div>

        {/* Connector */}
        <div className="flex justify-center mb-4">
          <div className="w-1 h-8 bg-cyan-500"></div>
        </div>

        {/* Supporting Arguments Header */}
        <h2 className="text-center text-cyan-400 font-bold mb-4 text-lg">SUPPORTING ARGUMENTS</h2>

        {/* Arguments Grid */}
        <div className="space-y-4 mb-6">
          
          {/* Argument 1 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">1</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">Each person has their own "personal" higher power</p>
                <p className="text-slate-400 text-sm mb-2">→ Suggests the higher power is internal, not external</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">BB:</span> "individual conception of God" (Wilson, p. 22)
                </div>
              </div>
            </div>
          </div>

          {/* Argument 2 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">2</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">The higher power's morality always matches the person's own moral code</p>
                <p className="text-slate-400 text-sm mb-2">→ The "discovered" God never has alien values; ergo, it's the person's own superego</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">Author:</span> "He never discovers a God whose morality belongs to an alien culture, let alone an alien species."
                </div>
              </div>
            </div>
          </div>

          {/* Argument 3 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">3</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">Non-believers succeed in AA as well as believers</p>
                <p className="text-slate-400 text-sm mb-2">→ Belief in external God is irrelevant; what matters is the psychological mechanism</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">BB:</span> "Many alcoholics entering the program are agnostics or atheists... such people are as likely to benefit" (Wilson, p. 46)
                </div>
              </div>
            </div>
          </div>

          {/* Argument 4 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">4</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">Mind-cure (hypnosis) produces effects similar to religious conversion</p>
                <p className="text-slate-400 text-sm mb-2">→ Both relax the conscious-unconscious barrier; conversion accesses internal resources, not external deity</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">VRE:</span> "a form of regeneration by relaxing, by letting go, psychologically indistinguishable from the Lutheran justification by faith" (James, p. 87)
                </div>
              </div>
            </div>
          </div>

          {/* Argument 5 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">5</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">The alcoholic is described as "internally divided"; recovery produces unity</p>
                <p className="text-slate-400 text-sm mb-2">→ Division = conduct vs. values; unity = realignment with superego</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">BB:</span> "a real Dr. Jekyll and Mr. Hyde" (Wilson, p. 21)
                </div>
              </div>
            </div>
          </div>

          {/* Argument 6 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">6</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">Will ≠ Desire; surrender reactivates will</p>
                <p className="text-slate-400 text-sm mb-2">→ Will represents values; desire represents urges. "Turning over will" to higher power = subordinating urges to values</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">Frankfurt (1984):</span> "one's will represents the dominion of one's values over one's behavior"
                </div>
              </div>
            </div>
          </div>

          {/* Argument 7 */}
          <div className="bg-slate-800 rounded-lg p-4 border border-cyan-600">
            <div className="flex items-start gap-3">
              <span className="bg-cyan-600 text-slate-900 font-bold rounded-full w-7 h-7 flex items-center justify-center shrink-0">7</span>
              <div>
                <p className="font-semibold text-cyan-300 mb-2">Projection is necessary because introspection has been corrupted</p>
                <p className="text-slate-400 text-sm mb-2">→ Years of rationalization turned introspection into a justification-machine; conscience must be externalized to be accessed</p>
                <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500">
                  <span className="text-emerald-400 font-semibold">Author:</span> "he has turned his faculty of introspection into a means by which to rationalize his degenerate behavior"
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* Connector */}
        <div className="flex justify-center mb-4">
          <div className="w-1 h-8 bg-rose-500"></div>
        </div>

        {/* Auxiliary Arguments */}
        <h2 className="text-center text-rose-400 font-bold mb-4 text-lg">AUXILIARY ARGUMENTS</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Why Atonement?</h4>
            <p className="text-sm text-slate-400">Making amends realigns behavior with values; maintains superego-alignment</p>
          </div>
          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Why Action-Orientation?</h4>
            <p className="text-sm text-slate-400">Action confronts reality → deflates grandiose ego; inaction breeds fantasy</p>
          </div>
          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Why Help Others?</h4>
            <p className="text-sm text-slate-400">Sustains ego-deflation; keeps focus external rather than narcissistic</p>
          </div>
        </div>

        {/* Critiques Section */}
        <h2 className="text-center text-violet-400 font-bold mb-4 text-lg">CRITIQUE OF JAMES' EPISTEMOLOGY</h2>
        
        <div className="bg-slate-800 rounded-lg p-4 border border-violet-600 mb-8">
          <p className="text-violet-300 font-semibold mb-2">James claims: Religious belief = "leap of faith" justified by consequences, same as empirical belief</p>
          <p className="text-slate-300 mb-3">Author's rebuttal:</p>
          <ul className="text-sm text-slate-400 space-y-2 ml-4">
            <li>• Empirical beliefs are justified by data-consistency, not consequences</li>
            <li>• Religious beliefs are either inconsistent or only <em>accidentally</em> consistent with data</li>
            <li>• "Self-fulfilling" optimism only works when the belief was already true (actualizing latent potential)</li>
          </ul>
          <div className="bg-slate-900 rounded p-3 text-sm italic border-l-2 border-emerald-500 mt-3">
            <span className="text-emerald-400 font-semibold">Author:</span> "In general, 'leaps of faith' tend to lead to nothing—except when they aren't really leaps of faith."
          </div>
        </div>

        {/* Final Formulation */}
        <div className="bg-emerald-800 rounded-lg p-6 border-2 border-emerald-400">
          <h2 className="text-lg font-bold mb-3 text-emerald-200">CONCLUDING FORMULATION</h2>
          <p className="text-emerald-100 italic">
            "The alcoholic's higher power is a projection of his superego. By surrendering to it, he realigns himself with his superego, and the resulting internal unity gives him peace of mind and strength of will. The alcoholic must project his superego in order to surrender to it owing to the fact that he has spent years justifying his degenerate conduct to himself, making it impossible for him to find anything other than rationalizations when he looks inwards for moral guidance."
          </p>
        </div>

      </div>
    </div>
  );
}
