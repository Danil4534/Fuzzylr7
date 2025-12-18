import { useState } from "react";

const DEFAULT_SAATY_SCALE = {
  "1 - Equally important": [1, 1, 1],
  "2 - Intermediate": [1, 2, 3],
  "3 - Weakly important": [2, 3, 4],
  "4 - Intermediate": [3, 4, 5],
  "5 - Fairly important": [4, 5, 6],
  "6 - Intermediate": [5, 6, 7],
  "7 - Strongly important": [6, 7, 8],
  "8 - Intermediate": [7, 8, 9],
  "9 - Absolutely important": [9, 9, 9],
};

export default function App() {
  const [satyScale, setSatyScale] = useState(DEFAULT_SAATY_SCALE);
  const [editingTerm, setEditingTerm] = useState(null);
  const [editValues, setEditValues] = useState(["0", "0", "0"]);

  const [numCriteria, setNumCriteria] = useState(3);
  const [numAlternatives, setNumAlternatives] = useState(3);

  const [criteria, setCriteria] = useState(
    Array(3).fill(0).map((_, i) => `Criteria ${i + 1}`)
  );

  const [alternatives, setAlternatives] = useState(
    Array(3).fill(0).map((_, i) => `Alternative ${i + 1}`)
  );

  const [criteriaMatrix, setCriteriaMatrix] = useState(() => {
    const matrix = {};
    for (let i = 0; i < 3; i++) {
      matrix[i] = {};
      for (let j = 0; j < 3; j++) {
        matrix[i][j] = "1 - Equally important";
      }
    }
    return matrix;
  });

  const [alternativesMatrices, setAlternativesMatrices] = useState(() => {
    const matrices = {};
    for (let c = 0; c < 3; c++) {
      matrices[c] = {};
      for (let i = 0; i < 3; i++) {
        matrices[c][i] = {};
        for (let j = 0; j < 3; j++) {
          matrices[c][i][j] = "1 - Equally important";
        }
      }
    }
    return matrices;
  });

  const [results, setResults] = useState(null);


  const triangleMultiply = (t1, t2) => [
    t1[0] * t2[0],
    t1[1] * t2[1],
    t1[2] * t2[2],
  ];

  const triangleAdd = (t1, t2) => [
    t1[0] + t2[0],
    t1[1] + t2[1],
    t1[2] + t2[2],
  ];

  const triangleInverse = (t) => [
    1 / t[2],
    1 / t[1],
    1 / t[0],
  ];

  const geometricMean = (values) => {
    const n = values.length;
    let result = [1, 1, 1];
    for (let v of values) {
      result = triangleMultiply(result, v);
    }
    return [
      Math.pow(result[0], 1 / n),
      Math.pow(result[1], 1 / n),
      Math.pow(result[2], 1 / n),
    ];
  };

  const defuzzify = (t) => {
    return (t[0] + 2 * t[1] + t[2]) / 4;
  };

  const findInverseKey = (value) => {
    const saaty = satyScale[value];
    if (!saaty) return undefined;
    const inv = triangleInverse(saaty);
    return Object.keys(satyScale).find(
      (k) =>
        JSON.stringify(satyScale[k]) ===
        JSON.stringify([
          Math.round(inv[0] * 10000) / 10000,
          Math.round(inv[1] * 10000) / 10000,
          Math.round(inv[2] * 10000) / 10000,
        ])
    );
  };

  const startEditTerm = (term) => {
    const values = satyScale[term];
    setEditingTerm(term);
    setEditValues([values[0].toString(), values[1].toString(), values[2].toString()]);
  };

  const saveEditTerm = () => {
    if (!editingTerm) return;
    const a = parseFloat(editValues[0]);
    const b = parseFloat(editValues[1]);
    const c = parseFloat(editValues[2]);

    if (isNaN(a) || isNaN(b) || isNaN(c) || a > b || b > c) {
      alert("Invalid values! Ensure a ≤ b ≤ c");
      return;
    }

    const newScale = { ...satyScale };
    newScale[editingTerm] = [a, b, c];
    setSatyScale(newScale);
    setEditingTerm(null);
  };

  const cancelEditTerm = () => {
    setEditingTerm(null);
  };

  const calculateCriteriaWeights = () => {
    const n = parseInt(numCriteria);
    const fuzzyValues = [];

    for (let i = 0; i < n; i++) {
      const values = [];
      for (let j = 0; j < n; j++) {
        const key = criteriaMatrix[i]?.[j];
        const saaty = (key ? satyScale[key] : null) || [1, 1, 1];
        values.push(saaty);
      }
      fuzzyValues.push(geometricMean(values));
    }

    let sumVector = [0, 0, 0];
    for (let v of fuzzyValues) {
      sumVector = triangleAdd(sumVector, v);
    }

    const invSum = triangleInverse(sumVector);
    const fuzzyWeights = fuzzyValues.map((v) =>
      triangleMultiply(v, invSum)
    );

    const defuzzified = fuzzyWeights.map(defuzzify);
    const sum = defuzzified.reduce((a, b) => a + b, 0);
    const normalized = defuzzified.map((w) => w / sum);

    return { fuzzyValues, fuzzyWeights, defuzzified, normalized };
  };

  const calculateAlternativeWeights = (criteriaIndex) => {
    const n = parseInt(numAlternatives);
    const fuzzyValues = [];

    for (let i = 0; i < n; i++) {
      const values = [];
      for (let j = 0; j < n; j++) {
        const key = alternativesMatrices[criteriaIndex]?.[i]?.[j];
        const saaty = (key ? satyScale[key] : null) || [1, 1, 1];
        values.push(saaty);
      }
      fuzzyValues.push(geometricMean(values));
    }

    let sumVector = [0, 0, 0];
    for (let v of fuzzyValues) {
      sumVector = triangleAdd(sumVector, v);
    }

    const invSum = triangleInverse(sumVector);
    const fuzzyWeights = fuzzyValues.map((v) =>
      triangleMultiply(v, invSum)
    );

    const defuzzified = fuzzyWeights.map(defuzzify);
    const sum = defuzzified.reduce((a, b) => a + b, 0);
    const normalized = defuzzified.map((w) => w / sum);

    return { fuzzyValues, fuzzyWeights, defuzzified, normalized };
  };

  const runFAHP = () => {
    const criteriaWeights = calculateCriteriaWeights();
    const altWeights = [];

    for (let c = 0; c < parseInt(numCriteria); c++) {
      altWeights.push(calculateAlternativeWeights(c));
    }

    const n = parseInt(numAlternatives);
    const scores = Array(n).fill(0);

    for (let a = 0; a < n; a++) {
      for (let c = 0; c < parseInt(numCriteria); c++) {
        scores[a] += criteriaWeights.normalized[c] * altWeights[c].normalized[a];
      }
    }

    const ranking = alternatives
      .map((alt, idx) => ({ alt, score: scores[idx], idx }))
      .sort((a, b) => b.score - a.score);

    setResults({
      criteriaWeights,
      altWeights,
      scores,
      ranking,
    });
  };

  const handleCriteriaChange = (index, value) => {
    const newCriteria = [...criteria];
    newCriteria[index] = value;
    setCriteria(newCriteria);
  };

  const handleAlternativeChange = (index, value) => {
    const newAlternatives = [...alternatives];
    newAlternatives[index] = value;
    setAlternatives(newAlternatives);
  };

  const handleMatrixChange = (i, j, value, isAlternatives = false, criteriaIdx = 0) => {
    if (isAlternatives) {
      const newMatrices = { ...alternativesMatrices };
      if (!newMatrices[criteriaIdx]) newMatrices[criteriaIdx] = {};
      if (!newMatrices[criteriaIdx][i]) newMatrices[criteriaIdx][i] = {};
      newMatrices[criteriaIdx][i][j] = value;
      if (i !== j) {
        const invValue = findInverseKey(value);
        if (invValue) {
          newMatrices[criteriaIdx][j][i] = invValue;
        }
      }
      setAlternativesMatrices(newMatrices);
    } else {
      const newMatrix = { ...criteriaMatrix };
      if (!newMatrix[i]) newMatrix[i] = {};
      newMatrix[i][j] = value;
      if (i !== j) {
        const invValue = findInverseKey(value);
        if (invValue) {
          newMatrix[j][i] = invValue;
        }
      }
      setCriteriaMatrix(newMatrix);
    }
  };

  const formatTriangle = (t) => `(${t[0].toFixed(4)}, ${t[1].toFixed(4)}, ${t[2].toFixed(4)})`;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-full mx-auto">
        <h1 className="text-4xl font-bold mb-8 text-gray-800">
          Fuzzy Analytical Hierarchy Process (FAHP)
        </h1>


        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-2xl font-semibold mb-4">Linguistic Terms and Triangular Fuzzy Numbers</h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border text-sm">
              <thead>
                <tr className="bg-gray-200">

                  <th className="border p-2">Linguistic Term</th>
                  <th className="border p-2">Triangular Fuzzy Number (a, b, c)</th>
                  <th className="border p-2">Reciprocal (1/c, 1/b, 1/a)</th>
                  <th className="border p-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(satyScale).map(([term, value], idx) => {
                  const [a, b, c] = value;
                  const reciprocal = triangleInverse(value);
                  const isEditing = editingTerm === term;

                  return (
                    <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>

                      <td className="border p-2">{term}</td>
                      <td className="border p-2 text-center font-mono">
                        {isEditing ? (
                          <div className="flex gap-1 justify-center">
                            <input type="number" step="0.1" value={editValues[0]} onChange={(e) => setEditValues([e.target.value, editValues[1], editValues[2]])} className="w-12 border rounded px-1 py-1" />
                            <input type="number" step="0.1" value={editValues[1]} onChange={(e) => setEditValues([editValues[0], e.target.value, editValues[2]])} className="w-12 border rounded px-1 py-1" />
                            <input type="number" step="0.1" value={editValues[2]} onChange={(e) => setEditValues([editValues[0], editValues[1], e.target.value])} className="w-12 border rounded px-1 py-1" />
                          </div>
                        ) : (
                          `(${a.toFixed(1)}, ${b.toFixed(1)}, ${c.toFixed(1)})`
                        )}
                      </td>
                      <td className="border p-2 text-center font-mono text-xs">
                        ({reciprocal[0].toFixed(3)}, {reciprocal[1].toFixed(3)}, {reciprocal[2].toFixed(3)})
                      </td>
                      <td className="border p-2 text-center">
                        {isEditing ? (
                          <div className="flex gap-1 justify-center">
                            <button onClick={saveEditTerm} className="px-2 py-1 bg-green-500 text-white rounded hover:bg-green-600 text-xs">Save</button>
                            <button onClick={cancelEditTerm} className="px-2 py-1 bg-red-500 text-white rounded hover:bg-red-600 text-xs">Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => startEditTerm(term)} className="px-2 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-xs">Edit</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>


        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-2xl font-semibold mb-4">Configuration</h2>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Number of Criteria:</label>
              <input type="number" min="2" max="5" value={numCriteria} onChange={(e) => { setNumCriteria(parseInt(e.target.value)); setCriteria(Array(parseInt(e.target.value)).fill(0).map((_, i) => `Criteria ${i + 1}`)); }} className="w-full border rounded px-3 py-2" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Number of Alternatives:</label>
              <input type="number" min="2" max="5" value={numAlternatives} onChange={(e) => { setNumAlternatives(parseInt(e.target.value)); setAlternatives(Array(parseInt(e.target.value)).fill(0).map((_, i) => `Alternative ${i + 1}`)); }} className="w-full border rounded px-3 py-2" />
            </div>
          </div>
        </div>


        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-xl font-semibold mb-4">Criteria Names</h3>
            {criteria.map((c, i) => (
              <input key={i} type="text" value={c} onChange={(e) => handleCriteriaChange(i, e.target.value)} className="w-full border rounded px-3 py-2 mb-2" />
            ))}
          </div>
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-xl font-semibold mb-4">Alternative Names</h3>
            {alternatives.map((a, i) => (
              <input key={i} type="text" value={a} onChange={(e) => handleAlternativeChange(i, e.target.value)} className="w-full border rounded px-3 py-2 mb-2" />
            ))}
          </div>
        </div>


        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h3 className="text-xl font-semibold mb-4">Pairwise Comparison of Criteria</h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border text-sm">
              <thead>
                <tr className="bg-gray-200">
                  <th className="border p-2">Criteria</th>
                  {criteria.map((c, j) => (
                    <th key={j} className="border p-2">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {criteria.map((c, i) => (
                  <tr key={i}>
                    <td className="border p-2 font-semibold">{c}</td>
                    {criteria.map((_, j) => (
                      <td key={j} className="border p-2">
                        <select value={criteriaMatrix[i]?.[j] || "1 - Equally important"} onChange={(e) => handleMatrixChange(i, j, e.target.value)} className="w-full text-xs border rounded px-2 py-1">
                          {Object.keys(satyScale).map((k) => (
                            <option key={k} value={k}>{k}</option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>


        {Array(parseInt(numCriteria)).fill(0).map((_, c) => (
          <div key={c} className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h3 className="text-xl font-semibold mb-4">Pairwise Comparison for Criterion: {criteria[c]}</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border text-sm">
                <thead>
                  <tr className="bg-gray-200">
                    <th className="border p-2">Alternatives</th>
                    {alternatives.map((a, j) => (
                      <th key={j} className="border p-2">{a}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {alternatives.map((a, i) => (
                    <tr key={i}>
                      <td className="border p-2 font-semibold">{a}</td>
                      {alternatives.map((_, j) => (
                        <td key={j} className="border p-2">
                          <select value={alternativesMatrices[c]?.[i]?.[j] || "1 - Equally important"} onChange={(e) => handleMatrixChange(i, j, e.target.value, true, c)} className="w-full text-xs border rounded px-2 py-1">
                            {Object.keys(satyScale).map((k) => (
                              <option key={k} value={k}>{k}</option>
                            ))}
                          </select>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        <button onClick={runFAHP} className="w-full bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 mb-6">
          Calculate FAHP Results
        </button>


        {results && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-2xl font-semibold mb-6">FAHP Results</h2>


            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Step 2: Geometric Mean of Fuzzy Comparison Values of Each Criterion</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border text-sm">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border p-2">Criteria</th>
                      {criteria.map((c, i) => (
                        <th key={i} className="border p-2">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border p-2 font-semibold">Geometric Mean</td>
                      {results.criteriaWeights.fuzzyValues.map((v, i) => (
                        <td key={i} className="border p-2 text-xs text-center">{formatTriangle(v)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>


            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Step 3c: Fuzzy Weights of Each Criterion</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border text-sm">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border p-2">Criteria</th>
                      {criteria.map((c, i) => (
                        <th key={i} className="border p-2">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border p-2 font-semibold">Fuzzy Weights</td>
                      {results.criteriaWeights.fuzzyWeights.map((w, i) => (
                        <td key={i} className="border p-2 text-xs text-center">{formatTriangle(w)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>


            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Step 4: Defuzzificated Values (Weights)</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border text-sm">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border p-2">Criteria</th>
                      {criteria.map((c, i) => (
                        <th key={i} className="border p-2">{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border p-2 font-semibold">Defuzzificated</td>
                      {results.criteriaWeights.defuzzified.map((d, i) => (
                        <td key={i} className="border p-2 text-center">{d.toFixed(4)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>


            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Step 5: Normalized Weights of Criteria</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border p-2">Criteria</th>
                      {criteria.map((c, i) => (
                        <th key={i} className="border p-2">{c}</th>
                      ))}
                      <th className="border p-2">Sum</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border p-2 font-semibold">Normalized Weight</td>
                      {results.criteriaWeights.normalized.map((w, i) => (
                        <td key={i} className="border p-2 text-center">{w.toFixed(4)}</td>
                      ))}
                      <td className="border p-2 text-center font-semibold">1</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>


            {criteria.map((crit, critIdx) => (
              <div key={critIdx} className="mb-6">
                <h3 className="text-lg font-semibold mb-3">Alternative Weights for Criterion: {crit}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border text-sm">
                    <thead>
                      <tr className="bg-gray-200">
                        <th className="border p-2">Alternatives</th>
                        {alternatives.map((a, i) => (
                          <th key={i} className="border p-2">{a}</th>
                        ))}
                        <th className="border p-2">Sum</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border p-2 font-semibold">Normalized Weight</td>
                        {results.altWeights[critIdx].normalized.map((w, i) => (
                          <td key={i} className="border p-2 text-center">{w.toFixed(4)}</td>
                        ))}
                        <td className="border p-2 text-center font-semibold">1</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Final Scores of Each Alternative</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border text-sm">
                  <thead>
                    <tr className="bg-gray-200">
                      <th className="border p-2">Criteria</th>
                      <th className="border p-2">Criteria Weight</th>
                      {alternatives.map((a, i) => (
                        <th key={i} className="border p-2">{a}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {criteria.map((c, critIdx) => (
                      <tr key={critIdx}>
                        <td className="border p-2 font-semibold">{c}</td>
                        <td className="border p-2 text-center">{results.criteriaWeights.normalized[critIdx].toFixed(4)}</td>
                        {results.altWeights[critIdx].normalized.map((w, i) => (
                          <td key={i} className="border p-2 text-center">{w.toFixed(4)}</td>
                        ))}
                      </tr>
                    ))}
                    <tr className="bg-blue-100 font-bold">
                      <td className="border p-2">Total Score</td>
                      <td className="border p-2"></td>
                      {results.scores.map((score, i) => (
                        <td key={i} className="border p-2 text-center">{score.toFixed(4)}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-xl font-semibold mb-3">Final Ranking</h3>
              <div className="space-y-3">
                {results.ranking.map((item, rank) => (
                  <div key={rank} className="bg-blue-50 border border-blue-200 rounded p-4">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-semibold">{rank + 1}. {item.alt}</span>
                      <span className="text-2xl font-bold text-blue-600">{item.score.toFixed(4)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}