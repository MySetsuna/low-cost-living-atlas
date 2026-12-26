// Low-Cost Living Atlas — agent runtime skeleton (open agentic web)
// Loads agent-network.json, exposes place/guide/ledger agents to the page
// and to other agentic websites. Rule engine first; LLM optional via user key.
(function () {
  const AtlasRuntime = {
    // Agent system prompt lives in agent.js (AtlasAgent.SYSTEM_PROMPT) and agent-network.json systemPrompt.
    get systemPrompt(){ return window.AtlasAgent ? AtlasAgent.systemPrompt() : ''; },
    network: null,
    async init() {
      try {
        const r = await fetch('agent-network.json');
        this.network = await r.json();
        console.log('[atlas] agent network loaded:', this.network.agents.map(a => a.id).join(', '));
      } catch (e) {
        console.warn('[atlas] agent-network.json not loaded (file:// ?):', e.message);
      }
      return this.network;
    },
    // Place agent: answer questions from local place data (no LLM needed)
    placeAgent(place, question) {
      if (window.AtlasAgent) return AtlasAgent.askAgent(place, question, null);
      return place.feature;
    },
    // Ledger agent: daily cost accounting + freedom index
    ledgerAgent(place, savings, dayNet) {
      const months = place.costMid ? Math.floor(savings / place.costMid) : 0;
      return { freedomMonths: months, dayNet: dayNet,
        advice: window.AtlasAgent ? AtlasAgent.T('planLedger',{net:dayNet,self:0}) : '' };
    },
    // Guide agent: small goals for a place
    guideAgent(place) {
      return place.goals || (window.AtlasAgent ? [AtlasAgent.T('nx2'),AtlasAgent.T('nx5'),AtlasAgent.T('nx4')] : []);
    }
  };
  window.AtlasRuntime = AtlasRuntime;
})();
