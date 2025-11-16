const { createApp } = Vue;

const taskModalComponent = {
    name: 'task-modal',
    props: {
        task: { type: Object, required: true },
    },
    emits: ['save', 'close', 'delete'],
    data() {
        return {
            taskData: JSON.parse(JSON.stringify(this.task)),
            tagsString: this.task.tags ? this.task.tags.join(', ') : ''
        };
    },
    computed: {
        isNewTask() {
            return this.taskData.id === null;
        }
    },
    template: '#task-modal-template'
};


const taskCardComponent = {
    name: 'task-card',
    props: ['task', 'level', 'onEditFn', 'onToggleCompletionFn', 'onAddSubtaskFn', 'getTagColorFn'],
    emits: [],
    template: '#task-card-template',
    components: {
        'draggable': vuedraggable,
    },
    computed: {
        cardFontSize() {
            const baseSize = 16; // Base font size in pixels
            const reduction = 2; // Pixels to reduce per level
            const minSize = 10; // Minimum font size
            const newSize = baseSize - (this.level * reduction);
            return `${Math.max(minSize, newSize)}px`;
        }
    }
};



const app = createApp({
    data() {
        return {
            tasks: [],
            hideCompleted: false,
            isModalOpen: false,
            taskBeingEdited: null,
            taskListBeingEdited: null,
            isDragging: false
        };
    },
    components: {
        'draggable': vuedraggable,
        'task-card': taskCardComponent,
        'task-modal': taskModalComponent,
    },
    computed: {
        filteredTasks: {
            get() {
                let processedTasks = this.tasks;
                if (this.hideCompleted) {
                    processedTasks = this.filterCompletedTasks(processedTasks);
                }
                return processedTasks;
            },
             set(reorderedVisibleTasks) {
                const visibleTasks = reorderedVisibleTasks;
                const visibleTaskIds = new Set(visibleTasks.map(t => t.id));
                const hiddenTopLevelTasks = this.tasks.filter(task => !visibleTaskIds.has(task.id));
                this.tasks = [...visibleTasks, ...hiddenTopLevelTasks];
            }
        }
    },
    methods: {
        openModal({task = null, taskList = null}){
            this.taskBeingEdited = task || {
                id: null,
                title: '',
                description: '',
                tags: [],
                subtasks: [],
                completed: false,
            };
            this.taskListBeingEdited = taskList
            this.isModalOpen = true;
        },
        closeModal() {
            this.isModalOpen = false;
            this.taskBeingEdited = null;
            this.taskListBeingEdited = null;
        },

        handleTaskSave(editedTask) {
            // Tags are already processed into an array from the modal component
            if (editedTask.id && this.taskBeingEdited) {
                Object.assign(this.taskBeingEdited, editedTask);
            } else if (this.taskListBeingEdited) {
                editedTask.id = Date.now();
                this.taskListBeingEdited.push(editedTask);
            }
            this.closeModal();
        },

        handleTaskDelete(taskId) {
            if (confirm('Are you sure you want to delete this task and all its subtasks?')) {
                this.findAndRemoveTask(taskId, this.tasks);
                this.closeModal();
            }
        },

        findAndRemoveTask(taskId, tasks) {
            const taskIndex = tasks.findIndex(t => t.id === taskId);
            if (taskIndex > -1) {
                tasks.splice(taskIndex, 1);
                return true; // Task found and removed
            }
            // If not found, search in subtasks
            for (const task of tasks) {
                if (task.subtasks && this.findAndRemoveTask(taskId, task.subtasks)) {
                    return true;
                }
            }
            return false; // Task not found in this branch
        },

        toggleTaskCompletion(task) {
            task.completed = !task.completed;
        },

        filterCompletedTasks(tasks) {
            return tasks.reduce((acc, task) => {
                if (!task.completed) {
                    const newTask = { ...task };
                    newTask.subtasks = this.filterCompletedTasks(task.subtasks);
                    acc.push(newTask);
                }
                return acc;
            }, []);
        },
        
        getTagColor(tag) {
            let hash = 0;
            for (let i = 0; i < tag.length; i++) {
                hash = tag.charCodeAt(i) + ((hash << 5) - hash);
            }
            const colors = ['#0079bf', '#61bd4f', '#ff9f1a', '#eb5a46', '#c377e0', '#f2d600', '#00c2e0'];
            const index = Math.abs(hash % colors.length);
            return colors[index];
        }
    },
    created() {
        const savedTasks = localStorage.getItem('tasky-tasks');
        if (savedTasks) {
            this.tasks = JSON.parse(savedTasks);
        }
        // DEBUG. Some tasks for testing
        else {
            this.tasks = [
                { id: 1, title: 'Project Kick-off', description: 'Initial meeting with the team.', subtasks: [], tags: ['important', 'meeting'], completed: false },
                { id: 2, title: 'Design Phase', description: 'Create mockups for all pages.', subtasks: [
                    { id: 21, title: 'Homepage Design', description: 'Desktop and mobile views.', subtasks: [
                        { id: 211, title: 'Gather assets', description: '', subtasks: [], tags: [], completed: true },
                    ], tags: ['UI', 'web'], completed: true },
                    { id: 22, title: 'Dashboard Design', description: 'Needs data visualization.', subtasks: [], tags: ['UI', 'data'], completed: false }
                ], tags: ['design'], completed: false },
                { id: 3, title: 'Development', description: 'Build out the core features.', subtasks: [], tags: ['coding', 'backend'], completed: false }
            ];
        }
    },
    watch: {
        tasks: {
            handler(updatedTasks) {
                localStorage.setItem('tasky-tasks', JSON.stringify(updatedTasks));
            },
            deep: true
        }
    }
});

app.mount('#app');

// To enable PWA functionalities
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then(registration => {
        console.log('ServiceWorker registration successful with scope: ', registration.scope);
      })
      .catch(err => {
        console.log('ServiceWorker registration failed: ', err);
      });
  });
}