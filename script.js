/* Projeto: Pets S.O.S (Protótipo)
   Desenvolvedor: Kaick Ribeiro Barbosa
   RU: 4917612
*/
document.addEventListener("DOMContentLoaded", () => {
    
    // Pegando os elementos principais do HTML
    const menuLinks = document.querySelectorAll(".dashboard-menu nav a");
    const reportForm = document.getElementById("report-form");
    const animalListContainer = document.getElementById("animal-list");
    const pages = document.querySelectorAll(".page");
    const successMessageEl = document.getElementById("form-success-message");
    const errorMessageEl = document.getElementById("form-error-message");

    // Função 1: Controla a navegação do menu
    function handleMenuClick(event) {
        event.preventDefault(); 
        const targetPageId = event.currentTarget.getAttribute("data-target");

        // Esconde todas as páginas
        pages.forEach(page => page.classList.remove("active"));
        // Mostra a página clicada
        const targetPage = document.getElementById(targetPageId);
        if (targetPage) targetPage.classList.add("active");

        // Atualiza a cor laranja no menu
        document.querySelector(".dashboard-menu nav li.active").classList.remove("active");
        event.currentTarget.parentElement.classList.add("active");

        // Se clicou em "Animais Registrados", atualiza a lista
        if (targetPageId === "page-lista") {
            renderAnimalList();
        }
    }

    // Função 2: Controla o envio do formulário
    async function handleFormSubmit(event) {
        event.preventDefault();
        hideMessages();

        try {
            // 1. Pedir Localização (GPS)
            showLoadingMessage("Pedindo sua localização... Por favor, autorize no navegador.");
            const location = await getCurrentLocation();
            
            // 2. Comprimir Imagens
            showLoadingMessage("Comprimindo e processando imagens...");
            const files = document.getElementById("animal-foto").files;
            const imageBase64Array = await getCompressedBase64ForMultipleFiles(files); 

            // 3. Pegar dados do formulário
            const localDesc = document.getElementById("animal-local").value;
            const descricao = document.getElementById("animal-descricao").value;
            const contato = document.getElementById("animal-contato").value; 

            // 4. Formatar a data/hora
            const now = new Date();
            const date = now.toLocaleDateString("pt-BR");
            const time = now.toLocaleTimeString("pt-BR", { hour: '2-digit', minute: '2-digit' });
            const timestamp = `${date} ${time}`;

            // 5. Criar o objeto 'animal'
            const newAnimal = {
                id: Date.now(),
                imageSrcs: imageBase64Array, 
                localDesc: localDesc,  
                descricao: descricao,
                contato: contato, 
                location: { 
                    lat: location.coords.latitude,
                    lon: location.coords.longitude
                },
                timestamp: timestamp 
            };

            // 6. Salvar no localStorage
            const animals = JSON.parse(localStorage.getItem("pets_sos_animals")) || [];
            animals.unshift(newAnimal);
            localStorage.setItem("pets_sos_animals", JSON.stringify(animals)); 

            // 7. Limpar formulário e mostrar sucesso
            reportForm.reset();
            showSuccessMessage("Alerta registrado com sucesso! Você pode vê-lo em 'Animais Registrados'.");

        } catch (error) {
            // 8. Lidar com erros
            console.error("Erro ao registrar alerta:", error);
            if (error.name === "QuotaExceededError") {
                showErrorMessage("Erro de Quota: As imagens ainda são muito grandes! Tente enviar menos fotos.");
            } else if (error.code === 1) { 
                showErrorMessage("Você negou a permissão de localização. Não foi possível registrar o alerta.");
            } else {
                showErrorMessage(`Erro: ${error.message}`);
            }
        }
    }

    // Função 3: Mostra os cards na tela
    function renderAnimalList() {
        const animals = JSON.parse(localStorage.getItem("pets_sos_animals")) || [];
        animalListContainer.innerHTML = ""; 

        if (animals.length === 0) {
            animalListContainer.innerHTML = "<p>Nenhum animal registrado ainda. Seja o primeiro a ajudar!</p>";
            return;
        }

        animals.forEach(animal => {
            const card = document.createElement("div");
            card.className = "animal-card"; 

            // Cria o HTML do carrossel de imagens
            let imagesHTML = '<p><em>(Sem foto)</em></p>';
            if (animal.imageSrcs && animal.imageSrcs.length > 0) {
                const imageTags = animal.imageSrcs
                    .filter(src => src)
                    .map(src => `<img src="${src}" alt="Foto do animal">`)
                    .join('');
                
                imagesHTML = `
                    <div class="carousel-wrapper">
                        <div class="image-carousel" style="transform: translateX(0%);">
                            ${imageTags}
                        </div>
                        <button class="carousel-btn prev-btn"><</button>
                        <button class="carousel-btn next-btn">></button>
                        <button class="zoom-btn">➕</button>
                    </div>
                `;
            }
            
            const locationInfo = animal.localDesc ? `Descrição do local: ${animal.localDesc}` : 'Descrição do local: Não informado';
            
            // Cria a URL do Google Maps
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=$${animal.location.lat},${animal.location.lon}`;

            // Cria o botão de WhatsApp (se tiver número preenchido pelo usuário)
            let contactHTML = '';
            if (animal.contato && animal.contato.trim() !== '') {
                const whatsappNumber = normalizePhoneNumber(animal.contato);
                const whatsappUrl = `https://wa.me/55${whatsappNumber}`;
                
                contactHTML = `
                    <a href="${whatsappUrl}" class="contact-button" target="_blank" rel="noopener noreferrer">
                        <i class="fa-brands fa-whatsapp"></i> Entrar em Contato
                    </a>
                `;
            }

            // Monta o HTML final do card
            card.innerHTML = `
                <div class="card-media">
                    ${imagesHTML}
                </div>
                
                <div class="card-info">
                    <h3>${locationInfo}</h3>
                    <p>Situação: ${animal.descricao}</p>
                    <small>Registrado em: ${animal.timestamp}</small>
                    
                    <div class="card-actions">
                        <a href="${mapsUrl}" class="map-button" target="_blank" rel="noopener noreferrer">
                            <i class="fa-solid fa-map-location-dot"></i> Ver localização
                        </a>
                        ${contactHTML}
                    </div>
                </div>
            `;
            
            animalListContainer.appendChild(card);
            
            // Adiciona a lógica de clique no carrossel e no zoom
            const carouselWrapper = card.querySelector('.carousel-wrapper');
            if (carouselWrapper) {
                setupCarousel(carouselWrapper, animal.imageSrcs.filter(src => src).length);
                
                const zoomBtn = carouselWrapper.querySelector('.zoom-btn');
                if (zoomBtn) {
                    zoomBtn.addEventListener('click', (e) => {
                        e.stopPropagation(); 
                        card.classList.toggle('expanded');
                        
                        if (card.classList.contains('expanded')) {
                            zoomBtn.innerHTML = '➖';
                        } else {
                            zoomBtn.innerHTML = '➕';
                        }
                    });
                }
            }
        });
    }
    
    // Função 4: Lógica das setas do carrossel
    function setupCarousel(wrapper, totalImages) {
        const imageContainer = wrapper.querySelector('.image-carousel');
        const prevBtn = wrapper.querySelector('.prev-btn');
        const nextBtn = wrapper.querySelector('.next-btn');
        
        let currentIndex = 0;

        if (totalImages <= 1) {
            prevBtn.style.display = 'none';
            nextBtn.style.display = 'none';
            return; 
        }

        function updateSlide() {
            imageContainer.style.transform = `translateX(-${currentIndex * 100}%)`;
        }

        nextBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            currentIndex = (currentIndex === totalImages - 1) ? 0 : currentIndex + 1;
            updateSlide();
        });

        prevBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            currentIndex = (currentIndex === 0) ? totalImages - 1 : currentIndex - 1;
            updateSlide();
        });
    }

    // Funções Auxiliares
    
    // Pegar Localização (GPS)
    function getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!navigator.geolocation) {
                reject(new Error("Geolocalização não é suportada pelo seu navegador."));
            }
            navigator.geolocation.getCurrentPosition(resolve, reject);
        });
    }

    // Limpar o número de WhatsApp
    function normalizePhoneNumber(phone) {
        return phone.replace(/[^0-9]/g, '');
    }

    // Comprimir UMA imagem
    function getCompressedBase64(file) {
        return new Promise((resolve, reject) => {
            if (!file) {
                resolve(null);
            }

            const reader = new FileReader();
            reader.readAsDataURL(file); 
            reader.onload = (event) => {
                const img = new Image(); 
                img.src = event.target.result; 
                
                img.onload = () => {
                    const MAX_WIDTH = 1024;
                    const MAX_HEIGHT = 1024;
                    
                    let width = img.width;
                    let height = img.height;

                    if (width > height) {
                        if (width > MAX_WIDTH) {
                            height *= MAX_WIDTH / width;
                            width = MAX_WIDTH;
                        }
                    } else {
                        if (height > MAX_HEIGHT) {
                            width *= MAX_HEIGHT / height;
                            height = MAX_HEIGHT;
                        }
                    }

                    const canvas = document.createElement('canvas');
                    canvas.width = width;
                    canvas.height = height;
                    
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
                    
                    resolve(dataUrl); 
                };
                
                img.onerror = (error) => reject(error);
            };
            
            reader.onerror = (error) => reject(error);
        });
    }

    // Comprimir VÁRIAS imagens
    function getCompressedBase64ForMultipleFiles(files) {
        if (!files || files.length === 0) {
            return Promise.resolve([]); 
        }
        
        const filesArray = Array.from(files);
        const promises = filesArray.map(file => getCompressedBase64(file));
        
        return Promise.all(promises);
    }

    // Funções de Feedback (Mensagens de Sucesso/Erro)
    function showSuccessMessage(message) {
        errorMessageEl.style.display = "none";
        successMessageEl.textContent = message;
        successMessageEl.style.display = "block";
    }

    function showErrorMessage(message) {
        successMessageEl.style.display = "none";
        errorMessageEl.textContent = message;
        errorMessageEl.style.display = "block";
    }
    
    function showLoadingMessage(message) {
        successMessageEl.style.display = "none";
        errorMessageEl.style.display = "none";
        successMessageEl.textContent = message;
        successMessageEl.style.display = "block";
    }

    function hideMessages() {
        successMessageEl.style.display = "none";
        errorMessageEl.style.display = "none";
    }

    // Inicialização (Onde tudo começa)
    // Adiciona os "ouvintes" de clique nos botões
    menuLinks.forEach(link => link.addEventListener("click", handleMenuClick));
    if (reportForm) reportForm.addEventListener("submit", handleFormSubmit);

    // Carrega a lista de animais assim que a página abre
    if (document.querySelector("#page-lista.active")) {
        renderAnimalList();
    }
});