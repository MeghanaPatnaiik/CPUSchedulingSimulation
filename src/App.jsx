import React, { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { Trash2, Plus, ChevronDown } from 'lucide-react';

const App = () => {
  const [processes, setProcesses] = useState([]);
  const [processId, setProcessId] = useState('');
  const [burstTime, setBurstTime] = useState('');
  const [arrivalTimeMode, setArrivalTimeMode] = useState('default');
  const [arrivalTime, setArrivalTime] = useState('0');
  const [selectedAlgorithm, setSelectedAlgorithm] = useState('');
  const [timeQuantum, setTimeQuantum] = useState('');
  const [processPriorities, setProcessPriorities] = useState({});
  const [simulationQueue, setSimulationQueue] = useState([]);
  const [simulationMessage, setSimulationMessage] = useState('');
  const [isSimulating, setIsSimulating] = useState(false);
  const [processColors, setProcessColors] = useState({});
  const [ganttChart, setGanttChart] = useState([]);
  const [completedProcesses, setCompletedProcesses] = useState([]);
  const [isAnimating, setIsAnimating] = useState(false);
  const [ganttProgress, setGanttProgress] = useState(0);
  const [currentGanttSegment, setCurrentGanttSegment] = useState(-1);
  const [showGanttButton, setShowGanttButton] = useState(false);
  const [executionResults, setExecutionResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const ganttChartRef = useRef(null);
  const resultsRef = useRef(null);

  const algorithms = [
    { id: 'fcfs', label: 'FCFS (First Come First Served)' },
    { id: 'sjf-preemptive', label: 'SJF - Preemptive' },
    { id: 'sjf-non-preemptive', label: 'SJF - Non Preemptive' },
    { id: 'round-robin', label: 'Round Robin' },
    { id: 'priority-preemptive', label: 'Priority - Preemptive' },
    { id: 'priority-non-preemptive', label: 'Priority - Non Preemptive' }
  ];

  // Vibrant color palette for processes
  const colorPalette = [
    'bg-[#FF6B6B]', 'bg-[#4ECDC4]', 'bg-[#FFE66D]', 'bg-[#6A0572]', 'bg-[#AB83A1]',
    'bg-[#5C80BC]', 'bg-[#F79256]', 'bg-[#6610F2]', 'bg-[#20C997]', 'bg-[#E84855]',
    'bg-[#3185FC]', 'bg-[#F9C80E]', 'bg-[#EA526F]', 'bg-[#23CE6B]', 'bg-[#D62246]'
  ];

  // Scroll to element function
  const scrollToRef = (ref) => {
    if (ref && ref.current) {
      ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const addProcess = () => {
    if (!processId || !burstTime) {
      alert('Please enter Process ID and Burst Time');
      return;
    }

    if (processes.find(p => p.id === processId)) {
      alert('Process ID already exists');
      return;
    }

    const newProcess = {
      id: processId,
      burstTime: parseInt(burstTime),
      arrivalTime: arrivalTimeMode === 'default' ? 0 : parseInt(arrivalTime)
    };

    setProcesses([...processes, newProcess]);
    setProcessId('');
    setBurstTime('');
    setArrivalTime('0');
  };

  const removeProcess = (processIdToRemove) => {
    setProcesses(processes.filter(p => p.id !== processIdToRemove));
    const newPriorities = { ...processPriorities };
    delete newPriorities[processIdToRemove];
    setProcessPriorities(newPriorities);
  };

  const handlePriorityChange = (processId, priority) => {
    setProcessPriorities({
      ...processPriorities,
      [processId]: parseInt(priority)
    });
  };

  const isPriorityAlgorithm = selectedAlgorithm.includes('priority');
  const isRoundRobin = selectedAlgorithm === 'round-robin';

  // Generate vibrant colors for processes
  const generateProcessColors = (processes) => {
    const colorMap = {};
    processes.forEach((process, index) => {
      if (!colorMap[process.id]) {
        colorMap[process.id] = colorPalette[index % colorPalette.length];
      }
    });
    return colorMap;
  };

  // Calculate execution results
  const calculateResults = (queue, originalProcesses) => {
    const results = [];
    const processMap = {};
    
    // Initialize process tracking
    originalProcesses.forEach(p => {
      processMap[p.id] = {
        id: p.id,
        arrivalTime: p.arrivalTime,
        burstTime: p.burstTime,
        completionTime: 0,
        startTime: null,
        remainingTime: p.burstTime
      };
    });

    let currentTime = 0;
    
    // Calculate completion times from the execution queue
    queue.forEach((process, index) => {
      const processInfo = processMap[process.id];
      
      if (processInfo.startTime === null) {
        processInfo.startTime = currentTime;
      }
      
      // For preemptive algorithms, we need to track remaining time
      if (processInfo.remainingTime > 0) {
        processInfo.remainingTime -= process.burstTime;
        
        if (processInfo.remainingTime <= 0) {
          processInfo.completionTime = currentTime + process.burstTime + processInfo.remainingTime;
        }
      }
      
      currentTime += process.burstTime;
    });

    // Calculate TAT and WT for each process
    Object.values(processMap).forEach(processInfo => {
      const turnaroundTime = processInfo.completionTime - processInfo.arrivalTime;
      const waitingTime = turnaroundTime - processInfo.burstTime;
      
      results.push({
        processId: processInfo.id,
        arrivalTime: processInfo.arrivalTime,
        burstTime: processInfo.burstTime,
        completionTime: processInfo.completionTime,
        turnaroundTime,
        waitingTime
      });
    });

    return results.sort((a, b) => a.processId.localeCompare(b.processId));
  };

  // Animate Gantt chart execution
  const animateGanttExecution = async (queue) => {
    setIsAnimating(true);
    setGanttProgress(0);
    setCurrentGanttSegment(-1);
    setCompletedProcesses([]);
    setShowResults(false);
    
    // Scroll to Gantt chart
    scrollToRef(ganttChartRef);
    
    const totalTime = queue.reduce((sum, process) => sum + process.burstTime, 0);
    let accumulatedTime = 0;

    // First, create all segments at once
    const allSegments = [];
    for (let i = 0; i < queue.length; i++) {
      const process = queue[i];
      const startTime = accumulatedTime;
      const endTime = accumulatedTime + process.burstTime;
      const startPercentage = (startTime / totalTime) * 100;
      const endPercentage = (endTime / totalTime) * 100;

      allSegments.push({
        processId: process.id,
        startTime,
        endTime,
        duration: process.burstTime,
        color: processColors[process.id],
        startPercentage,
        endPercentage
      });

      accumulatedTime += process.burstTime;
    }

    setGanttChart(allSegments);

    // Now animate the progress bar filling
    for (let i = 0; i < allSegments.length; i++) {
      const segment = allSegments[i];
      setCurrentGanttSegment(i);

      // Animate the progress bar for this segment
      const segmentDuration = segment.duration * 500; // 500ms per time unit
      const steps = segment.duration * 20; // More steps for smoother animation
      
      for (let step = 0; step <= steps; step++) {
        const segmentProgress = (step / steps);
        const currentWidth = segment.startPercentage + (segment.endPercentage - segment.startPercentage) * segmentProgress;
        setGanttProgress(currentWidth);
        
        await new Promise(resolve => setTimeout(resolve, segmentDuration / steps));
      }

      // Mark process as completed and remove from cylinder
      setCompletedProcesses(prev => [...prev, segment.processId]);
      
      // Small pause between processes
      await new Promise(resolve => setTimeout(resolve, 300));
    }

    setCurrentGanttSegment(-1);
    setIsAnimating(false);
    setGanttProgress(100); // Keep it filled at 100%
    setSimulationMessage('Execution Complete! All processes have finished.');
    
    // Calculate and show results
    const results = calculateResults(queue, processes);
    setExecutionResults(results);
    setShowResults(true);
    
    // Scroll to results after a brief delay
    setTimeout(() => {
      scrollToRef(resultsRef);
    }, 800);
  };

  const startGanttExecution = () => {
    if (simulationQueue.length > 0) {
      setSimulationMessage('Starting Gantt Chart Execution...');
      setTimeout(() => {
        animateGanttExecution(simulationQueue);
      }, 500);
    }
  };

  // FCFS Scheduling Algorithm
  const fcfsScheduling = (processes) => {
    return [...processes].sort((a, b) => a.arrivalTime - b.arrivalTime);
  };

  // SJF Non-Preemptive Scheduling
  const sjfNonPreemptiveScheduling = (processes) => {
    const result = [];
    const remainingProcesses = [...processes];
    let currentTime = 0;
    
    while (remainingProcesses.length > 0) {
      const availableProcesses = remainingProcesses.filter(p => p.arrivalTime <= currentTime);
      
      if (availableProcesses.length === 0) {
        const nextArrival = Math.min(...remainingProcesses.map(p => p.arrivalTime));
        currentTime = nextArrival;
        continue;
      }
      
      const selectedProcess = availableProcesses.reduce((min, p) => {
        if (p.burstTime < min.burstTime) return p;
        if (p.burstTime === min.burstTime && p.arrivalTime < min.arrivalTime) return p;
        return min;
      });
      
      result.push({
        ...selectedProcess,
        executionTime: currentTime
      });
      
      currentTime += selectedProcess.burstTime;
      const processIndex = remainingProcesses.findIndex(p => p.id === selectedProcess.id);
      remainingProcesses.splice(processIndex, 1);
    }
    
    return result;
  };

  // SJF Preemptive Scheduling
  const sjfPreemptiveScheduling = (processes) => {
    const result = [];
    const remainingProcesses = processes.map(p => ({...p, remainingTime: p.burstTime}));
    let currentTime = 0;
    let completed = 0;
    
    while (completed < processes.length) {
      const availableProcesses = remainingProcesses.filter(p => 
        p.arrivalTime <= currentTime && p.remainingTime > 0
      );
      
      if (availableProcesses.length === 0) {
        currentTime++;
        continue;
      }
      
      const shortestProcess = availableProcesses.reduce((min, p) => {
        if (p.remainingTime < min.remainingTime) return p;
        if (p.remainingTime === min.remainingTime && p.arrivalTime < min.arrivalTime) return p;
        return min;
      });
      
      result.push({
        ...shortestProcess,
        executionTime: currentTime,
        burstTime: 1 // Each step is 1 time unit
      });
      
      shortestProcess.remainingTime--;
      if (shortestProcess.remainingTime === 0) {
        completed++;
      }
      currentTime++;
    }
    
    return result;
  };

  // Priority Non-Preemptive Scheduling
  const priorityNonPreemptiveScheduling = (processes) => {
    const result = [];
    const remainingProcesses = processes.map(p => ({
      ...p,
      priority: processPriorities[p.id] || 999
    }));
    let currentTime = 0;
    
    while (remainingProcesses.length > 0) {
      const availableProcesses = remainingProcesses.filter(p => p.arrivalTime <= currentTime);
      
      if (availableProcesses.length === 0) {
        const nextArrival = Math.min(...remainingProcesses.map(p => p.arrivalTime));
        currentTime = nextArrival;
        continue;
      }
      
      const selectedProcess = availableProcesses.reduce((min, p) => {
        if (p.priority < min.priority) return p;
        if (p.priority === min.priority && p.arrivalTime < min.arrivalTime) return p;
        return min;
      });
      
      result.push({
        ...selectedProcess,
        executionTime: currentTime
      });
      
      currentTime += selectedProcess.burstTime;
      const processIndex = remainingProcesses.findIndex(p => p.id === selectedProcess.id);
      remainingProcesses.splice(processIndex, 1);
    }
    
    return result;
  };

  // Priority Preemptive Scheduling
  const priorityPreemptiveScheduling = (processes) => {
    const result = [];
    const remainingProcesses = processes.map(p => ({
      ...p,
      remainingTime: p.burstTime,
      priority: processPriorities[p.id] || 999
    }));
    let currentTime = 0;
    let completed = 0;
    
    while (completed < processes.length) {
      const availableProcesses = remainingProcesses.filter(p => 
        p.arrivalTime <= currentTime && p.remainingTime > 0
      );
      
      if (availableProcesses.length === 0) {
        currentTime++;
        continue;
      }
      
      const highestPriorityProcess = availableProcesses.reduce((min, p) => {
        if (p.priority < min.priority) return p;
        if (p.priority === min.priority && p.arrivalTime < min.arrivalTime) return p;
        return min;
      });
      
      result.push({
        ...highestPriorityProcess,
        executionTime: currentTime,
        burstTime: 1 // Each step is 1 time unit
      });
      
      highestPriorityProcess.remainingTime--;
      if (highestPriorityProcess.remainingTime === 0) {
        completed++;
      }
      currentTime++;
    }
    
    return result;
  };

  // Round Robin Scheduling
  const roundRobinScheduling = (processes) => {
    const result = [];
    const queue = [];
    const remainingProcesses = processes.map(p => ({...p, remainingTime: p.burstTime}));
    const quantum = parseInt(timeQuantum);
    let currentTime = 0;
    let completed = 0;
    
    // Add processes that arrive at time 0
    remainingProcesses
      .filter(p => p.arrivalTime <= currentTime)
      .sort((a, b) => a.arrivalTime - b.arrivalTime)
      .forEach(p => queue.push(p));
    
    while (completed < processes.length) {
      if (queue.length === 0) {
        const nextArrival = remainingProcesses
          .filter(p => p.arrivalTime > currentTime && p.remainingTime > 0)
          .sort((a, b) => a.arrivalTime - b.arrivalTime)[0];
        
        if (nextArrival) {
          currentTime = nextArrival.arrivalTime;
          queue.push(nextArrival);
        }
        continue;
      }
      
      const currentProcess = queue.shift();
      const executionTime = Math.min(quantum, currentProcess.remainingTime);
      
      result.push({
        ...currentProcess,
        executionTime: currentTime,
        burstTime: executionTime
      });
      
      currentTime += executionTime;
      currentProcess.remainingTime -= executionTime;
      
      // Add processes that arrived during this execution
      remainingProcesses
        .filter(p => 
          p.arrivalTime > currentTime - executionTime && 
          p.arrivalTime <= currentTime && 
          p !== currentProcess && 
          p.remainingTime > 0 &&
          !queue.includes(p)
        )
        .forEach(p => queue.push(p));
      
      if (currentProcess.remainingTime === 0) {
        completed++;
      } else {
        queue.push(currentProcess);
      }
    }
    
    return result;
  };

  // Main simulation function
  const simulation = async () => {
    if (processes.length === 0) {
      alert('Please add at least one process');
      return;
    }
    
    if (!selectedAlgorithm) {
      alert('Please select a scheduling algorithm');
      return;
    }

    if (isRoundRobin && !timeQuantum) {
      alert('Please enter time quantum for Round Robin');
      return;
    }

    if (isPriorityAlgorithm) {
      const missingPriorities = processes.filter(p => !processPriorities[p.id]);
      if (missingPriorities.length > 0) {
        alert(`Please set priorities for: ${missingPriorities.map(p => p.id).join(', ')}`);
        return;
      }
    }

    setIsSimulating(true);
    setSimulationMessage('Getting the queue ready for implementation...');
    setSimulationQueue([]);
    setGanttChart([]);
    setCompletedProcesses([]);
    setShowResults(false);
    setGanttProgress(0);

    const colors = generateProcessColors(processes);
    setProcessColors(colors);

    await new Promise(resolve => setTimeout(resolve, 2000));

    let modifiedQueue = [];

    switch(selectedAlgorithm) {
      case 'fcfs':
        modifiedQueue = fcfsScheduling(processes);
        break;
      case 'sjf-non-preemptive':
        modifiedQueue = sjfNonPreemptiveScheduling(processes);
        break;
      case 'sjf-preemptive':
        modifiedQueue = sjfPreemptiveScheduling(processes);
        break;
      case 'priority-non-preemptive':
        modifiedQueue = priorityNonPreemptiveScheduling(processes);
        break;
      case 'priority-preemptive':
        modifiedQueue = priorityPreemptiveScheduling(processes);
        break;
      case 'round-robin':
        modifiedQueue = roundRobinScheduling(processes);
        break;
      default:
        modifiedQueue = [...processes];
    }

    setSimulationQueue(modifiedQueue);
    setSimulationMessage('Queue is successfully prepared... Buckle UP!!! Starting Execution.');
    setShowGanttButton(true);
  };

  const handleSimulate = () => {
    simulation();
  };

  // Cylinder component
  const Cylinder = () => {
    return (
      <div className="flex flex-col items-center justify-center h-full">
        <div className="relative mb-6">
          {/* Cylinder top ellipse */}
          <div className="w-48 h-16 bg-gradient-to-r from-[#4A90E2] to-[#2A71CB] rounded-full border-4 border-[#1A5AA1] shadow-lg"></div>
          
          {/* Cylinder body with scrollable content */}
          <div className="w-48 h-80 bg-gradient-to-r from-[#4A90E2] to-[#2A71CB] border-l-4 border-r-4 border-[#1A5AA1] relative overflow-hidden">
            {/* Process queue visualization inside cylinder */}
            <div className="absolute inset-0 p-4 overflow-y-auto scrollbar-thin scrollbar-track-[#B8D4F4] scrollbar-thumb-[#1A5AA1]">
              <div className="flex flex-col gap-2">
                {simulationQueue.length > 0 && (
                  <div className="text-white text-xs font-semibold mb-2 text-center sticky top-0 bg-[#2A71CB] py-1 rounded">
                    Execution Queue ({selectedAlgorithm.toUpperCase()}):
                  </div>
                )}
                {simulationQueue.map((process, index) => {
                  const isCompleted = completedProcesses.includes(process.id);
                  
                  return (
                    <motion.div
                      key={`${process.id}-${index}`}
                      initial={{ opacity: 1, scale: 1 }}
                      animate={{ 
                        opacity: isCompleted ? 0.6 : 1,
                        scale: isCompleted ? 0.95 : 1,
                      }}
                      transition={{ 
                        duration: 0.5,
                        ease: "easeOut"
                      }}
                      className={`rounded-lg p-2 shadow-md border-2 border-white flex-shrink-0 ${
                        processColors[process.id] || 'bg-white'
                      }`}
                    >
                      <div className="text-xs font-bold text-white text-center">
                        {process.id}
                        {process.timeSlice && <span className="text-blue-100"> (#{process.timeSlice})</span>}
                      </div>
                      <div className="text-xs text-white text-center">
                        BT: {process.burstTime}ms
                      </div>
                      <div className="text-xs text-white text-center">
                        AT: {process.arrivalTime}ms
                      </div>
                      {process.executionTime !== undefined && (
                        <div className="text-xs text-blue-100 text-center font-semibold">
                          Exec: {process.executionTime}ms
                        </div>
                      )}
                      {isPriorityAlgorithm && process.priority && (
                        <div className="text-xs text-white text-center font-semibold">
                          P: {process.priority}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
          
          {/* Cylinder bottom ellipse */}
          <div className="w-48 h-16 bg-gradient-to-r from-[#2A71CB] to-[#1A5AA1] rounded-full border-4 border-[#1A5AA1] shadow-lg"></div>
        </div>

        {/* Process Color Legend */}
        {Object.keys(processColors).length > 0 && (
          <div className="mb-4 p-3 bg-white rounded-lg shadow-md border-2 border-[#B8D4F4]">
            <h4 className="text-sm font-semibold text-[#1A5AA1] mb-2 text-center">Process Colors</h4>
            <div className="flex flex-wrap gap-2 justify-center">
              {Object.entries(processColors).map(([processId, color]) => (
                <div key={processId} className="flex items-center gap-1">
                  <div className={`w-4 h-4 rounded ${color} border border-gray-300`}></div>
                  <span className="text-xs font-medium text-gray-700">{processId}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Gantt Execution Button */}
        {showGanttButton && !isAnimating && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mt-4"
          >
            <button
              onClick={startGanttExecution}
              className="px-6 py-2 bg-[#4A90E2] text-white text-sm font-semibold rounded-lg hover:bg-[#1A5AA1] focus:outline-none focus:ring-2 focus:ring-[#B8D4F4] transition-colors shadow-md flex items-center justify-center gap-2"
            >
              <span>🚀 Start Gantt Chart Execution</span>
              <ChevronDown className="w-4 h-4" />
            </button>
          </motion.div>
        )}
        
        {/* Simulation message */}
        <div className="mt-6 p-4 bg-white rounded-lg border-2 border-[#B8D4F4] max-w-sm">
          <p className="text-sm font-medium text-[#1A5AA1] text-center">
            {simulationMessage || 'Ready to simulate! Click "Start Simulation" to begin.'}
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="w-screen flex flex-col min-h-screen bg-gradient-to-br from-[#F0F7FF] to-[#E1EFFE]">
      <div className="w-full h-[110px] mb-5 bg-gradient-to-r from-[#1A5AA1] to-[#4A90E2] absolute top-0 left-0 z-10 shadow-md">
        <h1 className="text-4xl text-white text-center pt-5 pl-10 font-bold">Simulate CPU Scheduling Algorithms</h1>
      </div>

      <div className="flex flex-col lg:flex-row">
        {/* Left Half - Form */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="w-full lg:w-1/2 ml-0 lg:ml-5 mt-[130px] bg-white rounded-lg shadow-lg p-6 max-h-[800px] overflow-y-auto"
        >
          {/* Process Input Form */}
          <div className="bg-[#F7FAFC] p-4 rounded-lg mb-4 shadow-sm border border-[#B8D4F4]">
            <h2 className="text-lg font-semibold mb-3 text-[#1A5AA1]">Add Process</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
              <div>
                <label className="block text-sm font-medium text-[#2A71CB] mb-1">Process ID</label>
                <input
                  type="text"
                  value={processId}
                  onChange={(e) => setProcessId(e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-[#B8D4F4] rounded focus:outline-none focus:ring-1 focus:ring-[#4A90E2]"
                  placeholder="P1, P2, etc."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#2A71CB] mb-1">Burst Time (ms)</label>
                <input
                  type="number"
                  value={burstTime}
                  onChange={(e) => setBurstTime(e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-[#B8D4F4] rounded focus:outline-none focus:ring-1 focus:ring-[#4A90E2]"
                  placeholder="10"
                />
              </div>
            </div>

            <div className="mb-3">
              <label className="block text-sm font-medium text-[#2A71CB] mb-1">Arrival Time Mode</label>
              <select
                value={arrivalTimeMode}
                onChange={(e) => setArrivalTimeMode(e.target.value)}
                className="w-full px-2 py-1 text-sm border border-[#B8D4F4] rounded focus:outline-none focus:ring-1 focus:ring-[#4A90E2]"
              >
                <option value="default">Set arrival time as default (0)</option>
                <option value="manual">Manually input arrival time</option>
              </select>
            </div>

            {arrivalTimeMode === 'manual' && (
              <div className="mb-3">
                <label className="block text-sm font-medium text-[#2A71CB] mb-1">Arrival Time (ms)</label>
                <input
                  type="number"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-[#B8D4F4] rounded focus:outline-none focus:ring-1 focus:ring-[#4A90E2]"
                />
              </div>
            )}

            <button
              onClick={addProcess}
              className="flex items-center px-3 py-1 bg-[#4A90E2] text-white text-sm rounded hover:bg-[#1A5AA1] focus:outline-none focus:ring-1 focus:ring-[#B8D4F4] transition-colors"
            >
              <Plus className="w-3 h-3 mr-1" />
              Add Process
            </button>
          </div>

          {/* Process Queue */}
          <div className="mb-4">
            <h2 className="text-lg font-semibold mb-3 text-[#1A5AA1]">Process Queue</h2>
            {processes.length === 0 ? (
              <p className="text-[#2A71CB] text-center py-3 text-sm">No processes in queue</p>
            ) : (
              <div className="bg-white border border-[#B8D4F4] rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[#B8D4F4]">
                    <tr>
                      <th className="px-2 py-2 text-left text-xs font-medium text-[#1A5AA1]">Process ID</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-[#1A5AA1]">Burst Time</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-[#1A5AA1]">Arrival Time</th>
                      <th className="px-2 py-2 text-left text-xs font-medium text-[#1A5AA1]">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {processes.map((process, index) => (
                      <tr key={process.id} className={index % 2 === 0 ? 'bg-[#F7FAFC]' : 'bg-white'}>
                        <td className="px-2 py-2 text-xs text-[#1A5AA1] font-semibold">{process.id}</td>
                        <td className="px-2 py-2 text-xs text-[#2A71CB]">{process.burstTime}ms</td>
                        <td className="px-2 py-2 text-xs text-[#2A71CB]">{process.arrivalTime}ms</td>
                        <td className="px-2 py-2">
                          <button
                            onClick={() => removeProcess(process.id)}
                            className="text-red-600 hover:text-red-800 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Algorithm Selection */}
          <div className="mb-4">
            <h2 className="text-lg font-semibold mb-3 text-[#1A5AA1]">Select CPU Scheduling Algorithm</h2>
            <div className="space-y-1 bg-[#F7FAFC] p-3 rounded-lg border border-[#B8D4F4]">
              {algorithms.map((algorithm) => (
                <label key={algorithm.id} className="flex items-center space-x-2 cursor-pointer py-1">
                  <input
                    type="radio"
                    name="algorithm"
                    value={algorithm.id}
                    checked={selectedAlgorithm === algorithm.id}
                    onChange={(e) => setSelectedAlgorithm(e.target.value)}
                    className="form-radio h-3 w-3 text-[#4A90E2]"
                  />
                  <span className="text-xs text-[#2A71CB]">{algorithm.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Time Quantum for Round Robin */}
          {isRoundRobin && (
            <div className="mb-4 p-3 bg-[#B8D4F4] border border-[#4A90E2] rounded-lg">
              <h3 className="text-sm font-medium mb-2 text-[#1A5AA1]">Round Robin Configuration</h3>
              <div className="max-w-xs">
                <label className="block text-xs font-medium text-[#2A71CB] mb-1">Time Quantum (ms)</label>
                <input
                  type="number"
                  value={timeQuantum}
                  onChange={(e) => setTimeQuantum(e.target.value)}
                  className="w-full px-2 py-1 text-sm border border-[#4A90E2] rounded focus:outline-none focus:ring-1 focus:ring-[#1A5AA1]"
                  placeholder="Enter time quantum"
                />
              </div>
            </div>
          )}

          {/* Priority Settings for Priority Algorithms */}
          {isPriorityAlgorithm && (
            <div className="mb-4 p-3 bg-[#B8D4F4] border border-[#4A90E2] rounded-lg">
              <h3 className="text-sm font-medium mb-2 text-[#1A5AA1]">Priority Configuration Required</h3>
              <p className="text-xs text-[#2A71CB] mb-3">
                <strong>Priority Algorithm Selected:</strong> Please set priority for each process (lower number = higher priority)
              </p>
              
              {processes.length === 0 ? (
                <div className="text-center py-2 text-[#4A90E2]">
                  <p className="text-xs">No processes in queue. Please add processes first.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2">
                    {processes.map((process) => (
                      <div key={process.id} className="bg-white p-2 rounded border border-[#4A90E2]">
                        <label className="block text-xs font-medium text-[#2A71CB] mb-1">
                          Process <span className="font-semibold text-[#1A5AA1]">{process.id}</span> Priority
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={processPriorities[process.id] || ''}
                          onChange={(e) => handlePriorityChange(process.id, e.target.value)}
                          className="w-full px-2 py-1 text-sm border border-[#B8D4F4] rounded focus:outline-none focus:ring-1 focus:ring-[#4A90E2]"
                          placeholder="Enter priority (1, 2, 3...)"
                        />
                        <small className="text-xs text-[#4A90E2]">
                          Burst: {process.burstTime}ms, Arrival: {process.arrivalTime}ms
                        </small>
                      </div>
                    ))}
                  </div>
                  
                  <div className="p-2 bg-[#F7FAFC] rounded border border-[#B8D4F4]">
                    <p className="text-xs font-medium text-[#1A5AA1]">Priority Status:</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {processes.map((process) => (
                        <span
                          key={process.id}
                          className={`px-1 py-0.5 rounded text-xs ${
                            processPriorities[process.id]
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {process.id}: {processPriorities[process.id] || 'Not Set'}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Simulate Button */}
          <div className="text-center">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSimulate}
              className="px-6 py-2 bg-[#1A5AA1] text-white text-sm font-semibold rounded hover:bg-[#0F3A6B] focus:outline-none focus:ring-1 focus:ring-[#4A90E2] transition-colors"
            >
              Start Simulation
            </motion.button>
          </div>
        </motion.div>

        {/* Right Half - Cylinder Visualization */}
        <motion.div

          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="w-1/2 mt-[130px] mr-5 bg-gradient-to-br from-[#eef3f9] to-[#b3cde4] rounded-lg shadow-lg p-6 min-h-[800px]"
        >
          <h2 className="text-2xl font-bold text-center mb-6 text-[#001b2e]">Process Execution Queue</h2>
          <Cylinder />
        </motion.div>
      </div>

      {/* Gantt Chart Section - Full Width Below */}
      {ganttChart.length > 0 && (
        <motion.div
          ref={ganttChartRef}
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="mx-5 mt-8 mb-8 bg-[#eef3f9] rounded-lg shadow-lg p-6 border-2 border-[#b3cde4]"
        >
          <h3 className="text-2xl font-bold text-center mb-6 text-[#001b2e]">Gantt Chart Execution</h3>
          
          <div className="bg-white rounded-lg p-6 shadow-md border border-[#b3cde4] mb-6">
            <div className="relative h-16 bg-[#eef3f9] rounded-lg overflow-hidden border-2 border-[#b3cde4]">
              {/* Individual colored segments (static background) */}
              {ganttChart.map((segment, index) => (
                <div
                  key={`${segment.processId}-${index}`}
                  className={`absolute h-full ${segment.color} border-r border-white opacity-40`}
                  style={{ 
                    left: `${segment.startPercentage}%`,
                    width: `${segment.endPercentage - segment.startPercentage}%`,
                  }}
                />
              ))}
              
              {/* Progressive filling overlay */}
              <div 
                className="absolute h-full bg-gradient-to-r from-[#537692] to-[#1d3f58] transition-all duration-75 ease-linear"
                style={{ width: `${ganttProgress}%` }}
              />
              
              {/* Current segment highlight */}
              {currentGanttSegment >= 0 && ganttChart[currentGanttSegment] && (
                <div
                  className={`absolute h-full ${ganttChart[currentGanttSegment].color} opacity-90 flex items-center justify-center`}
                  style={{ 
                    left: `${ganttChart[currentGanttSegment].startPercentage}%`,
                    width: `${Math.min(
                      ganttProgress - ganttChart[currentGanttSegment].startPercentage,
                      ganttChart[currentGanttSegment].endPercentage - ganttChart[currentGanttSegment].startPercentage
                    )}%`,
                  }}
                >
                  <span className="text-xs font-bold text-white drop-shadow">
                    {ganttChart[currentGanttSegment].processId}
                  </span>
                </div>
              )}
            </div>
            
            {/* Time labels */}
            <div className="flex justify-between mt-3 text-sm text-[#1d3f58] font-medium">
              <span>0ms</span>
              <span>{ganttChart.reduce((sum, seg) => sum + (seg.endTime - seg.startTime), 0)}ms</span>
            </div>
            
            {/* Process segments labels */}
            <div className="mt-4 space-y-2">
              <h4 className="text-sm font-semibold text-[#001b2e]">Process Execution Timeline:</h4>
              <div className="flex flex-wrap gap-2">
                {ganttChart.map((segment, index) => (
                  <div key={`label-${index}`} className="flex items-center gap-2 text-xs">
                    <div className={`w-4 h-4 ${segment.color} rounded border border-[#537692]`}></div>
                    <span className="text-[#1d3f58]">
                      {segment.processId}: {segment.startTime}-{segment.endTime}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Results Table */}
      {showResults && executionResults.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="mx-5 mb-8 bg-[#eef3f9] rounded-lg shadow-lg p-6 border-2 border-[#b3cde4]"
        >
          <h3 className="text-2xl font-bold text-center mb-6 text-[#001b2e]">Execution Results</h3>
          
          <div className="bg-white rounded-lg border border-[#b3cde4] overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-[#1d3f58] text-white">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Process ID</th>
                  <th className="px-4 py-3 text-left font-medium">Arrival Time</th>
                  <th className="px-4 py-3 text-left font-medium">Burst Time</th>
                  <th className="px-4 py-3 text-left font-medium">Completion Time</th>
                  <th className="px-4 py-3 text-left font-medium">Turnaround Time</th>
                  <th className="px-4 py-3 text-left font-medium">Waiting Time</th>
                </tr>
              </thead>
              <tbody>
                {executionResults.map((result, index) => (
                  <tr key={result.processId} className={index % 2 === 0 ? 'bg-[#eef3f9]' : 'bg-white'}>
                    <td className="px-4 py-3 text-[#001b2e] font-semibold">{result.processId}</td>
                    <td className="px-4 py-3 text-[#1d3f58]">{result.arrivalTime}ms</td>
                    <td className="px-4 py-3 text-[#1d3f58]">{result.burstTime}ms</td>
                    <td className="px-4 py-3 text-[#1d3f58]">{result.completionTime}ms</td>
                    <td className="px-4 py-3 text-[#537692] font-semibold">{result.turnaroundTime}ms</td>
                    <td className="px-4 py-3 text-[#537692] font-semibold">{result.waitingTime}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {/* Average calculations */}
            <div className="bg-[#b3cde4] px-4 py-3 border-t-2 border-[#537692]">
              <div className="flex justify-center gap-8 text-sm font-semibold text-[#001b2e]">
                <div>
                  Average Turnaround Time: {' '}
                  <span className="text-[#1d3f58]">
                    {(executionResults.reduce((sum, result) => sum + result.turnaroundTime, 0) / executionResults.length).toFixed(2)}ms
                  </span>
                </div>
                <div>
                  Average Waiting Time: {' '}
                  <span className="text-[#1d3f58]">
                    {(executionResults.reduce((sum, result) => sum + result.waitingTime, 0) / executionResults.length).toFixed(2)}ms
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default App;