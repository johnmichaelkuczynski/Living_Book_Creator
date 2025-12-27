import React from 'react';

export default function ComparativeAnalysis() {
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-6 font-sans">
      {/* Title */}
      <h1 className="text-2xl font-bold text-center mb-2 text-white">
        Comparative Analysis: Two Critiques of William James
      </h1>
      <p className="text-center text-slate-400 mb-8 text-sm">
        "Why Does AA Work?" vs. "Pragmatism: Epistemology Posing as Metaphysics"
      </p>

      {/* MASTER THESIS: The Common Move */}
      <div className="max-w-6xl mx-auto mb-8">
        <div className="bg-gradient-to-r from-amber-700 to-amber-600 rounded-lg p-5 border-2 border-amber-400 shadow-lg">
          <h2 className="text-lg font-bold mb-3 text-amber-100">SHARED ARGUMENTATIVE TEMPLATE</h2>
          <p className="text-amber-50 mb-3">
            Both papers execute the <span className="font-bold">same logical maneuver</span>:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
            <div className="bg-amber-900/50 rounded p-3 border border-amber-500">
              <span className="text-amber-300 font-bold">Step 1:</span> Identify a claim that conflates X with Y
            </div>
            <div className="bg-amber-900/50 rounded p-3 border border-amber-500">
              <span className="text-amber-300 font-bold">Step 2:</span> Show the claim is literally false
            </div>
            <div className="bg-amber-900/50 rounded p-3 border border-amber-500">
              <span className="text-amber-300 font-bold">Step 3:</span> Identify a related true claim nearby
            </div>
            <div className="bg-amber-900/50 rounded p-3 border border-amber-500">
              <span className="text-amber-300 font-bold">Step 4:</span> The true claim distinguishes the objective from our access to it
            </div>
          </div>
        </div>
      </div>

      {/* Two-Column Comparison */}
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        
        {/* LEFT: AA Paper */}
        <div className="space-y-4">
          <div className="bg-cyan-800 rounded-t-lg p-3 border-b-4 border-cyan-400">
            <h3 className="font-bold text-lg text-cyan-100">"Why Does AA Work?"</h3>
            <p className="text-cyan-300 text-sm">Domain: Psychology of Addiction & Religion</p>
          </div>

          {/* Central Thesis */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-cyan-500">
            <h4 className="font-bold text-cyan-400 mb-2">CENTRAL THESIS</h4>
            <p className="text-sm">"Higher power" = projected superego. Projection necessary because rationalization corrupted introspection.</p>
          </div>

          {/* The Conflation */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-rose-500">
            <h4 className="font-bold text-rose-400 mb-2">THE CONFLATION CRITICIZED</h4>
            <p className="text-sm mb-2">James (WTB): Religious beliefs are "justified by consequences" in the <em>same way</em> as empirical beliefs.</p>
            <div className="bg-slate-900 rounded p-2 text-xs italic border-l-2 border-emerald-500">
              "The idea...that empirical hypotheses represent 'leaps of faith' embodies a failure to distinguish between simply guessing...and making a data-consistent—and therefore not faith-based—but potentially wrong judgment."
            </div>
          </div>

          {/* The Distinction */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-emerald-500">
            <h4 className="font-bold text-emerald-400 mb-2">THE DISTINCTION RESTORED</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-slate-700 rounded p-2">
                <span className="text-rose-300 font-semibold">FALSE:</span><br/>
                "Leap of faith" to external God
              </div>
              <div className="bg-slate-700 rounded p-2">
                <span className="text-emerald-300 font-semibold">TRUE:</span><br/>
                Projective access to internal superego
              </div>
            </div>
            <p className="text-slate-400 text-xs mt-2">The delusion is in the <em>representation</em>, not the <em>substance</em> of the change.</p>
          </div>

          {/* What Gets Redeemed */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-violet-500">
            <h4 className="font-bold text-violet-400 mb-2">WHAT GETS REDEEMED</h4>
            <p className="text-sm">Religious conversion is redeemed as <span className="text-violet-300">genuine psychological transformation</span> (superego-alignment yields internal unity → strength of will).</p>
          </div>

          {/* Role of Projection */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-amber-500">
            <h4 className="font-bold text-amber-400 mb-2">ROLE OF PROJECTION</h4>
            <p className="text-sm">Projection is <span className="text-amber-300">necessary</span> because the alcoholic has weaponized introspection against himself. He must externalize to access.</p>
            <div className="bg-slate-900 rounded p-2 text-xs italic border-l-2 border-emerald-500 mt-2">
              "he has turned his faculty of introspection into a means by which to rationalize his degenerate behavior"
            </div>
          </div>

          {/* Evaluation of James */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-slate-500">
            <h4 className="font-bold text-slate-400 mb-2">EVALUATION OF JAMES</h4>
            <p className="text-sm"><span className="text-emerald-400">VRE:</span> Used approvingly as corroborating evidence</p>
            <p className="text-sm"><span className="text-rose-400">WTB:</span> Criticized for bad epistemology (consequences ≠ data-consistency)</p>
          </div>
        </div>

        {/* RIGHT: Pragmatism Paper */}
        <div className="space-y-4">
          <div className="bg-violet-800 rounded-t-lg p-3 border-b-4 border-violet-400">
            <h3 className="font-bold text-lg text-violet-100">"Pragmatism: Epistemology Posing as Metaphysics"</h3>
            <p className="text-violet-300 text-sm">Domain: Pure Epistemology / Philosophy of Science</p>
          </div>

          {/* Central Thesis */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-violet-500">
            <h4 className="font-bold text-violet-400 mb-2">CENTRAL THESIS</h4>
            <p className="text-sm">Pragmatism confuses epistemology with ontology. (i)-(v) are false as claims about truth but encode true claims about knowledge-acquisition.</p>
          </div>

          {/* The Conflation */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-rose-500">
            <h4 className="font-bold text-rose-400 mb-2">THE CONFLATION CRITICIZED</h4>
            <p className="text-sm mb-2">James: Truth = usefulness; truth "happens" to ideas; truth is "made."</p>
            <div className="bg-slate-900 rounded p-2 text-xs italic border-l-2 border-emerald-500">
              "while it is absurd to identify the true with the useful, it is not absurd to so identify the true <em>in so far as it is worth learning</em>."
            </div>
          </div>

          {/* The Distinction */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-emerald-500">
            <h4 className="font-bold text-emerald-400 mb-2">THE DISTINCTION RESTORED</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-slate-700 rounded p-2">
                <span className="text-rose-300 font-semibold">FALSE:</span><br/>
                Truth = usefulness
              </div>
              <div className="bg-slate-700 rounded p-2">
                <span className="text-emerald-300 font-semibold">TRUE:</span><br/>
                Knowledge = useful truth
              </div>
            </div>
            <p className="text-slate-400 text-xs mt-2">Usefulness is a property of <em>knowledge</em>, not of truth per se.</p>
          </div>

          {/* What Gets Redeemed */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-violet-500">
            <h4 className="font-bold text-violet-400 mb-2">WHAT GETS REDEEMED</h4>
            <p className="text-sm">Pragmatist claims are redeemed as <span className="text-violet-300">insights about knowledge-acquisition</span>: (i)→(i+), (ii)→(ii+), etc.</p>
          </div>

          {/* Role of Projection */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-amber-500">
            <h4 className="font-bold text-amber-400 mb-2">ROLE OF "USEFUL FICTIONS"</h4>
            <p className="text-sm">Categories (knife, army, nation) are <span className="text-amber-300">not fictions</span>—they track real causal mechanisms. Usefulness requires correspondence.</p>
            <div className="bg-slate-900 rounded p-2 text-xs italic border-l-2 border-emerald-500 mt-2">
              "a 'fiction' isn't useful unless it tracks real causal mechanisms, in which case it isn't really a fiction"
            </div>
          </div>

          {/* Evaluation of James */}
          <div className="bg-slate-800 rounded-lg p-4 border-l-4 border-slate-500">
            <h4 className="font-bold text-slate-400 mb-2">EVALUATION OF JAMES</h4>
            <p className="text-sm"><span className="text-rose-400">(i)-(v):</span> Systematically dismantled as false</p>
            <p className="text-sm"><span className="text-emerald-400">(i+)-(v+):</span> Reconstructed as true claims about knowledge</p>
          </div>
        </div>
      </div>

      {/* PARALLEL STRUCTURE DIAGRAM */}
      <div className="max-w-6xl mx-auto mb-8">
        <h2 className="text-center text-lg font-bold text-white mb-4">ISOMORPHIC LOGICAL STRUCTURE</h2>
        
        <div className="bg-slate-800 rounded-lg p-5 border border-slate-600">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-600">
                  <th className="text-left p-2 text-slate-400">Structural Element</th>
                  <th className="text-left p-2 text-cyan-400">AA Paper</th>
                  <th className="text-left p-2 text-violet-400">Pragmatism Paper</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">The False Claim</td>
                  <td className="p-2">"Leap of faith" to external deity</td>
                  <td className="p-2">Truth = usefulness</td>
                </tr>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">The Hidden Truth</td>
                  <td className="p-2">Projective access to superego</td>
                  <td className="p-2">Knowledge = useful truth</td>
                </tr>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">Why Conflation Occurs</td>
                  <td className="p-2">Introspection corrupted → must externalize</td>
                  <td className="p-2">Knowledge always involves subject-object relation</td>
                </tr>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">The Objective Pole</td>
                  <td className="p-2">Superego (internal reality)</td>
                  <td className="p-2">Truth (world-property)</td>
                </tr>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">The Subjective Pole</td>
                  <td className="p-2">Projected "God" (representation)</td>
                  <td className="p-2">Knowledge (subject-world relation)</td>
                </tr>
                <tr className="border-b border-slate-700">
                  <td className="p-2 text-amber-400 font-semibold">What Usefulness Requires</td>
                  <td className="p-2">The "fiction" must be a foil for something real</td>
                  <td className="p-2">The "fiction" must track real causal mechanisms</td>
                </tr>
                <tr>
                  <td className="p-2 text-amber-400 font-semibold">James' Error</td>
                  <td className="p-2">Consequences ≠ data-consistency</td>
                  <td className="p-2">Truth ≠ usefulness</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* KEY DIFFERENCES */}
      <div className="max-w-6xl mx-auto mb-8">
        <h2 className="text-center text-lg font-bold text-rose-400 mb-4">KEY DIVERGENCES</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Direction of Reduction</h4>
            <p className="text-sm text-slate-300 mb-2"><span className="text-cyan-400">AA:</span> External → Internal</p>
            <p className="text-sm text-slate-400">"God" reduces to projected superego</p>
            <p className="text-sm text-slate-300 mt-2"><span className="text-violet-400">Pragmatism:</span> Metaphysics → Epistemology</p>
            <p className="text-sm text-slate-400">Claims about truth reduce to claims about knowledge</p>
          </div>

          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Status of the "Fiction"</h4>
            <p className="text-sm text-slate-300 mb-2"><span className="text-cyan-400">AA:</span> Fiction is <em>necessary</em></p>
            <p className="text-sm text-slate-400">Projection enables access that direct introspection cannot</p>
            <p className="text-sm text-slate-300 mt-2"><span className="text-violet-400">Pragmatism:</span> "Fiction" is <em>not really fiction</em></p>
            <p className="text-sm text-slate-400">Categories track real causal mechanisms</p>
          </div>

          <div className="bg-slate-800 rounded-lg p-4 border border-rose-600">
            <h4 className="font-bold text-rose-300 mb-2">Attitude Toward James</h4>
            <p className="text-sm text-slate-300 mb-2"><span className="text-cyan-400">AA:</span> Partial ally</p>
            <p className="text-sm text-slate-400">VRE used as evidence; WTB criticized</p>
            <p className="text-sm text-slate-300 mt-2"><span className="text-violet-400">Pragmatism:</span> Systematic opponent</p>
            <p className="text-sm text-slate-400">All five core claims dismantled</p>
          </div>
        </div>
      </div>

      {/* SYNTHESIS */}
      <div className="max-w-6xl mx-auto">
        <div className="bg-gradient-to-r from-emerald-800 to-emerald-700 rounded-lg p-5 border-2 border-emerald-400">
          <h2 className="text-lg font-bold mb-3 text-emerald-100">SYNTHESIS: THE MASTER PRINCIPLE</h2>
          <p className="text-emerald-50 mb-3">
            Both papers instantiate a single methodological principle:
          </p>
          <div className="bg-emerald-900/50 rounded p-4 border border-emerald-500 text-center">
            <p className="text-lg font-semibold text-emerald-200">
              When X appears to be Y, ask: <em>What real distinction is being collapsed?</em>
            </p>
            <p className="text-emerald-300 mt-2">
              The answer will distinguish the <span className="font-bold">objective</span> from our <span className="font-bold">mode of access</span> to it.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 text-sm">
            <div className="bg-emerald-900/30 rounded p-3">
              <span className="text-cyan-300 font-bold">AA:</span> "Finding God" ≈ projective access to superego
              <br/><span className="text-slate-400">Objective: superego | Access: projection as "God"</span>
            </div>
            <div className="bg-emerald-900/30 rounded p-3">
              <span className="text-violet-300 font-bold">Pragmatism:</span> "Truth is useful" ≈ knowledge is useful
              <br/><span className="text-slate-400">Objective: truth | Access: knowledge (useful truth)</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
